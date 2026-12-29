import { afterEach, describe, it, expect, vi } from 'vitest';
import { KidsGame } from '../model/kids-game';
import { TogetherGame, TOSS_MS } from '../model/together-game';
import { KidsSound } from './kids-sound';

afterEach(() => vi.unstubAllGlobals());

function recording() {
    const starts: number[] = [];
    const stops: number[] = [];
    const param = () => ({
        value: 0,
        setValueAtTime: vi.fn(),
        cancelScheduledValues: vi.fn(),
        setTargetAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
    });
    const node = () => ({
        context,
        connect: (to: AudioNode) => to,
        disconnect: vi.fn(),
        gain: param(),
        frequency: param(),
        pan: param(),
        setPeriodicWave: vi.fn(),
        start: (at: number) => starts.push(at),
        stop: (at: number) => stops.push(at),
    });
    const context: {
        currentTime: number;
        createGain: () => unknown;
        createOscillator: () => unknown;
        createPeriodicWave: () => unknown;
        createStereoPanner: () => unknown;
        createWaveShaper: () => unknown;
    } = {
        currentTime: 0,
        createGain: node,
        createOscillator: node,
        createPeriodicWave: vi.fn(),
        createStereoPanner: node,
        createWaveShaper: node,
    };
    const output = vi.fn(() => node() as unknown as AudioNode);
    const sound = new KidsSound(output);
    return { sound, output, context, starts, stops };
}

describe('Звук детской сцены', () => {
    it('восемьдесят касаний на одной стороне дают один ответ, вторая сторона вступает в ту же долю', () => {
        const { sound, starts, context } = recording();
        sound.start('on', 5, 0);
        context.currentTime = 0.3;
        const before = starts.length;
        for (let i = 0; i < 80; i++) sound.play('green');
        const left = starts.length - before;
        expect(left).toBe(2);
        expect(sound.play('red', 1)).toBe(true);
        expect(starts[before + left]).toBe(starts[before]);
        expect(starts[before] - context.currentTime).toBeLessThan(0.105);
        context.currentTime += 0.4;
        expect(sound.play('green')).toBe(true);
        sound.stop();
    });

    it('не озвучивает ранний перехват заранее и не повторяет ловлю в следующих кадрах', () => {
        const { sound, context } = recording();
        const game = new KidsGame(0, (event, side) => sound.event(event, side));
        const team = new TogetherGame(game);
        game.start(5, 0);
        const cues = vi.spyOn(sound, 'play');
        sound.start('on', 5, 0);
        team.press(1, 120, 330, 390, 844, 1);
        team.press(2, 290, 330, 390, 844, 85);
        for (const now of [100, 400, TOSS_MS]) {
            context.currentTime = now / 1000;
            team.update(now);
            sound.update(now, team);
        }
        expect(cues.mock.calls.some(([cue]) => cue === 'catch')).toBe(false);
        for (const now of [TOSS_MS + 1, TOSS_MS + 30, TOSS_MS + 101]) {
            context.currentTime = now / 1000;
            team.update(now);
            sound.update(now, team);
        }
        expect(cues.mock.calls.filter(([cue]) => cue === 'catch')).toEqual([['catch', 1]]);
        expect(cues.mock.calls.filter(([cue]) => cue === 'rainbow')).toHaveLength(1);
        sound.stop();
    });

    it('не открывает звук для тихого экрана и не возвращает отложенные ноты после ухода', () => {
        const { sound, output, starts, stops, context } = recording();
        sound.preview('off');
        sound.start('off', 5, 0);
        sound.play('flower');
        expect(output).not.toHaveBeenCalled();
        sound.preview('soft');
        sound.start('soft', 5, 0);
        sound.play('rainbow');
        context.currentTime = 0.1;
        sound.visibility(true);
        expect(Math.max(...stops.slice(-4))).toBeLessThan(0.15);
        const count = starts.length;
        sound.play('heart');
        sound.update(20000);
        sound.sleep();
        sound.visibility(false);
        sound.update(320000);
        sound.stop();
        sound.stop();
        expect(starts).toHaveLength(count);
    });

    it('после начала колыбельной и после уничтожения новые жесты молчат', () => {
        const { sound, starts, context } = recording();
        sound.start('on', 5, 0);
        context.currentTime = 300;
        sound.sleep();
        const n = starts.length;
        expect(starts.at(-1)).toBeGreaterThan(302);
        sound.sleep();
        sound.play('launch');
        sound.stop();
        sound.play('comet');
        expect(starts).toHaveLength(n);
    });

    it('каждое новое событие отвечает пять раз, в тишине не создаёт голосов', () => {
        const { sound, context, starts } = recording();
        const events = [
            'rocketLaunch',
            'starBurst',
            'rocketWiggle',
            'whaleFountain',
            'planetSmile',
            'crystalChime',
            'comet',
            'eggCrack',
            'chickHatch',
            'chickBoards',
            'starDelivery',
            'kittenPeek',
            'boatSail',
            'fishDelivery',
            'starTrain',
            'balloonParade',
            'beeBuzz',
            'jellyDance',
            'chickPeep',
            'potSprout',
            'bunnyEars',
            'basketLift',
            'carrotDelivery',
            'shellOpen',
            'bubbleKiss',
            'littleHearts',
            'starOrbit',
            'sleep',
        ] as const;
        for (const event of events) {
            for (let i = 0; i < 5; i++) {
                sound.start('on', 5, 0, true);
                context.currentTime += 1;
                const count = starts.length;
                sound.event(event, i % 2 ? 1 : 0);
                expect(starts.length, event).toBeGreaterThan(count);
                sound.stop();
                const off = starts.length;
                sound.event(event);
                expect(starts).toHaveLength(off);
            }
        }
    });

    it('без поддержки звука жесты по-прежнему работают', () => {
        vi.stubGlobal('AudioContext', undefined);
        const sound = new KidsSound();
        expect(() => {
            sound.preview('soft');
            sound.start('on', 5, 0);
            sound.play('green');
            sound.sleep();
            sound.stop();
        }).not.toThrow();
    });
});
