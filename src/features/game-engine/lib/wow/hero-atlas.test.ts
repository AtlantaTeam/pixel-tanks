import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { HERO_ATLAS } from './hero-atlas';

const FILE = 'public/game/hero-parts.png';

describe('Атлас сцены', () => {
    it('все детали помещаются в PNG и не заходят на соседей', async () => {
        const { width, height } = await sharp(FILE).metadata();
        const parts = Object.entries(HERO_ATLAS);
        for (const [key, [x, y, w, h]] of parts) {
            expect(x + w, key).toBeLessThanOrEqual(width);
            expect(y + h, key).toBeLessThanOrEqual(height);
            for (const [other, [x2, y2, w2, h2]] of parts) {
                if (key === other) continue;
                expect(
                    x + w <= x2 || x2 + w2 <= x || y + h <= y2 || y2 + h2 <= y,
                    key + ' / ' + other,
                ).toBe(true);
            }
        }
    });
    it('огненные пиксели пика взрыва не попадают в ленту травы', async () => {
        const orange = async ([left, top, width, height]: readonly number[]) => {
            const rgba = await sharp(FILE)
                .extract({ left, top, width, height })
                .ensureAlpha()
                .raw()
                .toBuffer();
            let count = 0;
            for (let i = 0; i < rgba.length; i += 4) {
                if (rgba[i] > 150 && rgba[i + 1] < rgba[i] * 0.75 && rgba[i + 3] > 120) count++;
            }
            return count;
        };
        expect(await orange(HERO_ATLAS.fire)).toBeGreaterThan(100);
        expect(await orange(HERO_ATLAS.turf)).toBe(0);
    });
});
