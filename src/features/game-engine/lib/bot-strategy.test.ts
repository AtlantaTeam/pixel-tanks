import { describe, expect, it } from 'vitest';
import { EWeaponKind } from '@/shared/model';
import { chooseBotMove, chooseBotShot, type TBotContext } from './bot-strategy';
import { emptyLanding, emptyPose, settlePose, traceShot } from './battle-shot';
import { stockArsenal } from './weapon-rules';

function fixture(round: number): TBotContext {
    const heights = new Array<number>(1000).fill(200);
    const shooter = emptyPose();
    const target = emptyPose();
    settlePose(heights, 700, 750, 1, shooter);
    settlePose(heights, 700, 250, 1, target);
    return {
        seed: '777',
        level: 3,
        round,
        hp: 100,
        targetHp: 100,
        slots: stockArsenal(),
        field: {
            width: 1000,
            height: 700,
            scale: 1,
            heights,
            wind: 0.003,
            gunX: shooter.gunX,
            gunY: shooter.gunY,
            shooter,
            target,
        },
    };
}

describe('Пристрелка v2', () => {
    it('воспроизводится от сида, не расходует патроны и не сдвигает грунт', () => {
        const c = fixture(1);
        const snapshot = structuredClone(c);
        expect(chooseBotShot(c)).toEqual(chooseBotShot(snapshot));
        expect(c).toEqual(snapshot);
    });

    it('на ровном поле первый выстрел идёт мимо, после поправок ошибка меньше', () => {
        const miss = (turn: number) => {
            const c = fixture(turn);
            const shot = chooseBotShot(c)!;
            const impact = emptyLanding();
            traceShot(c.field, Math.cos(shot.angle), Math.sin(shot.angle), shot.power, impact);
            return Math.abs(impact.x - c.field.target.x);
        };
        expect(miss(0)).toBeGreaterThan(60);
        expect(miss(1)).toBeLessThan(miss(0));
        expect(miss(4)).toBeLessThan(miss(1));
    });

    it('учитывает постоянный номер оставшегося слота и не стреляет из пустого', () => {
        const c = fixture(4);
        expect(chooseBotShot({ ...c, slots: [null, null] })).toBeNull();
        expect(chooseBotShot({ ...c, slots: [null, null, EWeaponKind.Digger] })).toMatchObject({
            slot: 2,
            weapon: EWeaponKind.Digger,
        });
    });

    it('подбирает укрытие только в пределах бюджета манёвров', () => {
        const c = fixture(2);
        const heights = [...c.field.heights];
        heights.fill(165, 630, 719);
        const position = { ...c, field: { ...c.field, heights } };
        expect(chooseBotMove(position, 0)).toBeLessThan(0);
        expect(chooseBotMove(position, 1)).toBe(0);
    });
});

it('на краю обрыва центр брони, точка выстрела и наклон относятся к одной опоре', () => {
    const heights = Array.from(
        { length: 360 },
        (_, i) => 280 - Math.max(0, Math.min(120, (i - 170) * 3)),
    );
    const pose = emptyPose();
    settlePose(heights, 480, 160, 1, pose);
    expect(pose.axisY / pose.axisX).toBeLessThanOrEqual(0.671);
    expect(pose.gunX).toBe(Math.floor(pose.x + 8 * pose.axisY));
    expect(pose.gunY).toBe(Math.floor(pose.y - 8 * pose.axisX));
    const center = pose.x - pose.axisY * pose.halfHeight;
    let gap = Infinity;
    heights.forEach((value, i) => {
        if (Math.abs(i - center) <= 24.6 * pose.axisX) {
            gap = Math.min(
                gap,
                480 - value - (pose.bottom + ((i - center) * pose.axisY) / pose.axisX),
            );
        }
    });
    expect(Math.abs(gap)).toBeLessThanOrEqual(0.51);
});
