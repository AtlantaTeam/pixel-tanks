import { barMix, beatPhase, nextBeat, prepareLoop } from './music-clock';

describe('Сетка музыкального времени', () => {
    it.each([100, 121, 125, 140, 160])('держит долю при %i BPM даже через час', (bpm) => {
        const grid = { start: 0.04, beat: 60 / bpm };
        const exact = grid.start + grid.beat * bpm * 60;
        expect(nextBeat(grid, exact)).toBeCloseTo(exact, 9);
        expect(nextBeat(grid, exact + 0.001)).toBeCloseTo(exact + grid.beat, 9);
        expect(beatPhase(grid, exact + grid.beat / 2)).toBeCloseTo(0.5, 8);
        expect(beatPhase(grid, 0)).toBe(0);
        expect(nextBeat(grid, 0)).toBe(grid.start);
    });

    it('сводит смену темпа на первой свободной доле старой записи', () => {
        const intro = { start: 1, beat: 60 / 125 };
        const battle = { start: nextBeat(intro, 3.38), beat: 60 / 160 };
        expect(battle.start).toBeCloseTo(3.4);
        expect(nextBeat(battle, 3.41)).toBeCloseTo(3.775);
    });

    it('после шести полных тактов убирает низ и возвращает партии по очереди', () => {
        expect(barMix(5)[1]).toBe(1);
        expect(barMix(6)[1]).toBeLessThan(0.05);
        expect(barMix(8)[1]).toBeLessThan(barMix(10)[1]);
        expect(barMix(12)[1]).toBe(1);
        expect(barMix(32)).toEqual(barMix(0));
    });

    it('сшивает защитное поле и компенсирует округление периода до семпла', () => {
        const pcm = new Float32Array(1200);
        pcm[79] = 0.2;
        pcm[1079] = 0.8;
        const buffer = {
            sampleRate: 1000,
            numberOfChannels: 1,
            length: pcm.length,
            getChannelData: () => pcm,
        };
        const loop = prepareLoop(buffer, 1.0003);
        expect(pcm[1079]).toBeCloseTo(pcm[79]);
        expect((loop.loopEnd - loop.loopStart) / loop.playbackRate).toBeCloseTo(1.0003, 8);
        expect(() => prepareLoop(buffer, 2)).toThrow('Петля короче партитуры');
    });
});
