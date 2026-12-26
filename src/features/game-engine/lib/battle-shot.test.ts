import { describe, expect, it } from 'vitest';
import { launchDirection, emptyLanding, emptyPose, settlePose, traceShot } from './battle-shot';
import { advanceProjectile } from './bullet-physics';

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
