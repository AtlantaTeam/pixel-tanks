// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { BattleSimulation } from '../model/battle-simulation';
import { battleField } from './battle-round';
import { emptyLanding, traceShot, launchDirection, emptyPose, settlePose } from './battle-shot';
import { advanceProjectile } from './bullet-physics';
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

describe('Траектория v2', () => {
    it('сохраняет целые скорости исходной пушки, включая оси и границы 30°', () => {
        for (let degree = -360; degree <= 360; degree++) {
            const angle = (degree * Math.PI) / 180;
            const vector = launchDirection(angle);
            for (let power = 1; power <= 20; power++) {
                const before = [(Math.cos(angle) * power) | 0, (Math.sin(angle) * power) | 0];
                const after = [(vector.cos * power) | 0, (vector.sin * power) | 0];
                if (before[0] !== after[0] || before[1] !== after[1])
                    expect(after, String(degree)).toEqual(before);
            }
        }
        expect(launchDirection(0)).toEqual({ cos: 1, sin: 0 });
    });

    it('до первого контакта пристрелка повторяет штатный шаг, включая ветер', () => {
        const heights = new Array(960).fill(200);
        const shooter = emptyPose(),
            target = emptyPose();
        settlePose(heights, 640, 150, 1, shooter);
        settlePose(heights, 640, 720, 1, target);
        const field = {
            heights,
            shooter,
            target,
            gunX: shooter.gunX,
            gunY: shooter.gunY,
            height: 640,
            width: 960,
            scale: 1,
            wind: -0.005,
        };
        const path = new Float32Array(400);
        const out = emptyLanding();
        const angle = -Math.PI / 4;
        const { cos, sin } = launchDirection(angle);
        traceShot(field, cos, sin, 8, out, path);
        const ref = {
            x: field.gunX + 35 * Math.cos(angle),
            y: field.gunY + 35 * Math.sin(angle),
            dx: 5,
            dy: -5,
        };
        expect(out.ticks).toBeGreaterThan(30);
        expect(out.bounces).toBe(0);
        for (let i = 0; i < out.ticks; i++) {
            advanceProjectile(ref, field.wind, true);
            expect([path[2 * i], path[2 * i + 1]]).toEqual([ref.x, ref.y]);
        }
    });
});
