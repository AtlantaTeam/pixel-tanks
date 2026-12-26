// @vitest-environment node
import { expect, it } from 'vitest';
import { BattleSimulation } from '../model/battle-simulation';
import { battleField } from './battle-round';
import { emptyLanding, traceShot, launchDirection } from './battle-shot';
import { Bullet } from './bullet';

it.each([
    { angle: 0, power: 1, wind: 0 },
    { angle: -0.65, power: 7, wind: 0.003 },
    { angle: -Math.PI / 2, power: 20, wind: -0.005 },
    { angle: Math.PI, power: 20, wind: 0.009 },
    { angle: -Math.PI / 3, power: 19, wind: -0.01 },
])('пристрелка и реальный снаряд совпадают до такта и координаты %j', ({ angle, power, wind }) => {
    const battle = new BattleSimulation({
        seed: '4196',
        width: 390,
        height: 844,
        insets: { top: 168, bottom: 208 },
        mode: 'standard',
        botLevel: 1,
    });
    const { player, enemy, ground } = battle;
    const field = battleField(player, enemy, ground, wind);
    const landing = emptyLanding();
    const direction = launchDirection(angle);
    traceShot(field, direction.cos, direction.sin, power, landing);
    player.gunpointAngle = angle;
    player.power = power;
    const bullet = new Bullet(field.width, field.height, ground, player, enemy, wind);
    let ticks = 0;
    do {
        bullet.move();
        ticks++;
    } while (!bullet.isHit() && ticks < 1500);
    expect(landing).toEqual({
        x: bullet.x,
        y: bullet.y,
        dx: bullet.dx,
        dy: bullet.dy,
        bounces: bullet.bounces,
        ticks,
        direct:
            bullet.hittedTank === player ? 'self' : bullet.hittedTank === enemy ? 'target' : null,
    });
});
