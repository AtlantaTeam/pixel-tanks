import { composeMenu, ridgeHeights } from './composition';

it.each([
    [390, 844],
    [768, 1024],
    [1280, 800],
    [1920, 1080],
    [320, 568],
    [844, 390],
    [568, 320],
    [430, 932],
])('выстрел и смена танка не конкурируют за касание на %i×%i', (w, h) => {
    const l = composeMenu(w, h);
    expect(l.logoY + l.logoHeight).toBeLessThan(l.ridge - l.hull * 0.66);
    expect(l.logoX).toBeGreaterThan(0);
    const heights = ridgeHeights(l);
    expect(heights[l.playerX]).toBe(h - l.ridge);
    expect(heights[w - l.playerX]).toBe(heights[l.playerX]);
    expect(heights[Math.floor(w / 2)]).toBeLessThan(heights[l.playerX]);
});
