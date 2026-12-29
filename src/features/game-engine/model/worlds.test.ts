// @vitest-environment node
import { expect, it } from 'vitest';
import { decodeReplayV6, encodeReplayV6 } from '@/entities/replays';
import { dailyWorld, parseWorldParam, WORLDS } from '@/shared/model';
import { battleField } from '../lib/battle-round';
import { emptyLanding, launchDirection, traceShot } from '../lib/battle-shot';
import { BattleSimulation } from './battle-simulation';
import { battleChallenge, verifyBattle } from './verify-battle';

const FIELD = {
    width: 390,
    height: 844,
    seed: '42',
    mode: 'standard',
    botLevel: 1,
    insets: { top: 112, bottom: 174 },
} as const;

it('выпущенный код без мира и явные Горы побайтно совпадают, включая исход и старый ветер', () => {
    const code =
        'BgIAAQEABDQxOTYFAAMgAGIAfAcAAQIDAAIABwABAgMAAgAGAQC_6ZmZmZmZmgcBBL_pmZmZmZmaBwAAlgEBv-mZmZmZmZoHAQK_6ZmZmZmZmgcBA7_pmZmZmZmaBw';
    const old = decodeReplayV6(code)!;
    expect(encodeReplayV6({ ...old, world: 'mountains' })).toBe(code);
    expect(verifyBattle(code)?.hp).toEqual({ player: 74, enemy: 0 });
    const battle = new BattleSimulation(FIELD);
    const explicit = new BattleSimulation({ ...FIELD, world: 'mountains' });
    expect(explicit.ground.heights).toEqual(battle.ground.heights);
    expect(explicit.wind).toBe(battle.wind);
});

it.each(WORLDS.slice(1))(
    '%s — другая земля, тот же ветер, проверка и вызов сохраняют поле',
    (world) => {
        const battle = new BattleSimulation({ ...FIELD, world });
        const base = new BattleSimulation(FIELD);
        expect(battle.wind).toBe(base.wind);
        expect(battle.ground.heights).not.toEqual(base.ground.heights);
        expect(battle.ground.heights.every(Number.isInteger)).toBe(true);
        for (const slot of battle.replay.arsenal.player.keys()) {
            if (battle.stage === 'over') break;
            expect(battle.play({ kind: 'fire', slot, angle: -0.8, power: 7 })).toBe(true);
            for (let i = 0; i < 5000 && !battle.ready && !battle.result; i++) battle.step();
        }
        const code = encodeReplayV6(battle.replay);
        expect(decodeReplayV6(code)?.world).toBe(world);
        expect(battle.result).not.toBeNull();
        expect(verifyBattle(code)).toEqual(battle.result);
        expect(battleChallenge(code)).toMatchObject({
            world,
            seed: FIELD.seed,
            field: { insets: FIELD.insets },
        });
    },
);

it.each([
    FIELD,
    { ...FIELD, width: 1280, height: 800, insets: { top: 98, bottom: 124 }, seed: '4196' },
])('на всех новых профилях со старта можно достать обе цели, ширина $width', (config) => {
    for (const world of WORLDS.slice(1)) {
        const { player, enemy, ground, wind } = new BattleSimulation({ ...config, world });
        for (const [a, b] of [
            [player, enemy],
            [enemy, player],
        ]) {
            const field = battleField(a, b, ground, wind);
            const hit = emptyLanding();
            let direct = false;
            for (let deg = 5; deg < 89 && !direct; deg++) {
                const { sin, cos } = launchDirection((-deg * Math.PI) / 180);
                for (let power = 3; power <= 20 && !direct; power++) {
                    traceShot(field, a === player ? cos : -cos, sin, power, hit);
                    direct = hit.direct === 'target';
                }
            }
            expect(direct, world + ' ' + (a === player ? 'слева' : 'справа')).toBe(true);
        }
    }
});

it('мир дня меняется в полночь UTC, неверные и повторяющиеся URL-параметры дают Горы', () => {
    expect(dailyWorld('daily-2026-12-26')).toBe('volcano');
    expect(dailyWorld('daily-2026-12-27')).toBe('mountains');
    expect(parseWorldParam(['city', 'moon'])).toBe('mountains');
    expect(parseWorldParam('other')).toBe('mountains');
    expect(parseWorldParam('moon')).toBe('moon');
});
