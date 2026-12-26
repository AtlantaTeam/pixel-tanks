export type TBeatGrid = { start: number; beat: number };

export function nextBeat(grid: TBeatGrid, time: number) {
    const index = Math.max(0, Math.ceil((time - grid.start) / grid.beat - 1e-8));
    return grid.start + index * grid.beat;
}

export function beatPhase(grid: TBeatGrid, time: number) {
    return (Math.max(0, time - grid.start) / grid.beat) % 1;
}

// Громкости слоёв в порядке барабаны / бас / гармония / мелодия.
export type TMix = readonly [number, number, number, number];
export const FULL: TMix = [1, 1, 1, 1];
export const REST: TMix = [0.09, 0.025, 0.65, 0.16];
export const BUILD: TMix = [0.54, 0.44, 0.94, 0.32];
export const LIFT: TMix = [0.82, 0.84, 1, 0.59];
export const AIR: TMix = [0.05, 0, 0.22, 0.08];
export const BOT: TMix = [0.35, 0.21, 0.72, 0.04];

/** Два оборота по 16 тактов. Полный первый заход длится 9–12 секунд. */
export function barMix(bar: number): TMix {
    const n = bar % 32;
    if (n < 6) return FULL;
    if (n < 8) return REST;
    if (n < 10) return BUILD;
    if (n < 12) return LIFT;
    if (n < 20) return FULL;
    if (n < 22) return BOT;
    if (n < 24) return BUILD;
    if (n < 28) return FULL;
    return n === 31 ? LIFT : BUILD;
}

/**
 * Защитные поля сборщика лежат вне петли. Подмешиваем конец предыдущего
 * периода перед началом нового, сглаживая расхождение кодека за 12 мс.
 */
export function prepareLoop(
    buffer: Pick<AudioBuffer, 'sampleRate' | 'length' | 'numberOfChannels' | 'getChannelData'>,
    seconds: number,
) {
    const rate = buffer.sampleRate;
    const length = Math.round(seconds * rate);
    const start = Math.round(0.08 * rate);
    const width = Math.round(0.012 * rate);
    if (buffer.length < start + length + width) throw new Error('Петля короче партитуры');
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const data = buffer.getChannelData(channel);
        for (let i = 0; i < width; i++) {
            const end = start + length - width + i;
            data[end] += (data[end - length] - data[end]) * (i / (width - 1));
        }
    }
    return {
        loopStart: start / rate,
        loopEnd: (start + length) / rate,
        playbackRate: length / (rate * seconds),
    };
}
