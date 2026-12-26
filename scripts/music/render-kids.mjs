// Звуки игровых событий и реальная подложка KidsSound. Без входных записей.
// node scripts/music/render-kids.mjs [solo together space friends levels hands five]
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const out = resolve('.wow/music');
await mkdir(out, { recursive: true });
const code = await build({
    stdin: {
        contents: `
            export { KidsSound } from './src/views/kids-page/lib/kids-sound';
            export { KidsGame } from './src/views/kids-page/model/kids-game';
            export { TogetherGame } from './src/views/kids-page/model/together-game';
        `,
        resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'kids',
});
const browser = await chromium.launch();
try {
    const page = await browser.newPage();
    await page.route('http://music.test/**', (route) =>
        route.fulfill({ contentType: 'text/html', body: '<html></html>' }),
    );
    await page.goto('http://music.test/');
    await page.addScriptTag({ content: code.outputFiles[0].text });
    let blocks = [];
    await page.exposeFunction('pcm', (s) => blocks.push(Buffer.from(s, 'base64')));
    const durations = {
        solo: 24,
        together: 28,
        space: 20,
        rockets: 29,
        friends: 22,
        levels: 6,
        hands: 12,
        five: 306,
    };
    for (const [name, seconds] of Object.entries(durations)) {
        if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue;
        blocks = [];
        const report = await page.evaluate(
            async ({ name, seconds }) => {
                const rate = 24000;
                const ctx = new OfflineAudioContext(2, seconds * rate, rate);
                const master = ctx.createGain();
                master.gain.value = name === 'hands' ? 1 : 0.6;
                master.connect(ctx.destination);
                let live = 0,
                    maxLive = 0;
                const oscillator = ctx.createOscillator.bind(ctx);
                ctx.createOscillator = () => {
                    const voice = oscillator();
                    maxLive = Math.max(maxLive, ++live);
                    voice.addEventListener('ended', () => live--);
                    return voice;
                };
                const sound = new kids.KidsSound(() => master);
                const game = new kids.KidsGame(0, (cue, side) => sound.event(cue, side));
                const pair =
                    name === 'together' || name === 'hands'
                        ? new kids.TogetherGame(game)
                        : undefined;
                game.start(5, 0);
                if (name !== 'levels') sound.start('on', 5, 0, name === 'rockets');
                const events = new Map();
                const at = (seconds, fn) => events.set(Math.round((seconds * 1000) / 80), fn);
                if (name === 'rockets') {
                    [
                        'rocketLaunch',
                        'starBurst',
                        'whaleFountain',
                        'planetSmile',
                        'comet',
                        'crystalChime',
                        'eggCrack',
                        'chickHatch',
                        'chickBoards',
                        'starDelivery',
                        'kittenPeek',
                        'boatSail',
                        'starTrain',
                        'balloonParade',
                        'sleep',
                    ].forEach((event, i) => at(0.45 + i * 1.59, () => sound.event(event, i % 2)));
                }
                const tap = (now, side, hit = false) => {
                    const x = hit ? 318 : side ? 293 : 97;
                    const y = hit ? 481 : 275;
                    const s = pair
                        ? pair.press(1 + side, x, y, 390, 844, now)
                        : game.fire(x, y, 390, 844, now);
                    if (s) sound.shot(s, side);
                };
                if (name === 'solo' || name === 'five') {
                    const times = [1.2, 3.2, 5, 6.7, 9.2, 11.6, 13.5, 15.4, 17.4, 19.3];
                    if (name === 'five') times.push(65, 72, 81, 114, 132, 135, 244, 266, 283, 288);
                    times.forEach((s, i) => at(s, (now) => tap(now, 0, i % 6 === 4)));
                }
                if (name === 'together') {
                    for (const [t, side, hold] of [
                        [1, 0, 0.16],
                        [2.78, 1, 0.16],
                        [4.67, 0, 1.57],
                        [5.42, 1, 0.42],
                        [9, 1, 0.24],
                        [12.4, 0, 1.2],
                        [12.56, 1, 0.32],
                        [16.4, 1, 0.45],
                        [19, 0, 1.64],
                        [19.72, 1, 0.64],
                        [23.9, 0, 0.18],
                    ]) {
                        at(t, (now) => tap(now, side));
                        at(t + hold, () => pair.release(1 + side));
                    }
                }
                if (name === 'space' || name === 'friends') {
                    const cues =
                        name === 'space'
                            ? [
                                  'launch',
                                  'comet',
                                  'planet',
                                  'landing',
                                  'launch',
                                  'stars',
                                  'comet',
                                  'planet',
                                  'landing',
                              ]
                            : [
                                  'rabbit',
                                  'bear',
                                  'kitten',
                                  'laugh',
                                  'rainbow',
                                  'heart',
                                  'flower',
                                  'firefly',
                                  'balloon',
                                  'yawn',
                              ];
                    cues.forEach((cue, i) => at(0.65 + 1.91 * i, () => sound.play(cue, i % 2)));
                }
                if (name === 'levels') {
                    ['on', 'soft', 'off'].forEach((volume, i) =>
                        at(0.4 + i * 1.76, () => sound.preview(volume)),
                    );
                }
                if (name === 'five') at(300, () => sound.sleep());
                else at(seconds - 0.64, () => sound.stop());

                // 80 мс = 15 квантов по 128 отсчётов. Не накапливаем ошибку округления.
                const tasks = [];
                for (let n = 1; n * 0.08 < seconds - 0.04; n++) {
                    tasks.push(
                        ctx.suspend(n * 0.08).then(() => {
                            const now = n * 80;
                            events.get(n)?.(now);
                            if (name === 'hands' && now < 9400) {
                                for (let i = 0; i < 80; i++) tap(now, i % 2);
                            }
                            game.update(now);
                            pair?.update(now);
                            sound.update(now, pair);
                            return ctx.resume();
                        }),
                    );
                }
                const [audio] = await Promise.all([ctx.startRendering(), ...tasks]);
                const l = audio.getChannelData(0),
                    r = audio.getChannelData(1);
                let peak = 0,
                    jump = 0,
                    rest = 0,
                    loudest = 0,
                    energy = 0;
                const samples = new Int16Array(2 * l.length);
                for (let i = 0; i < l.length; i++) {
                    const magnitude = Math.max(Math.abs(l[i]), Math.abs(r[i]));
                    if (i)
                        jump = Math.max(jump, Math.abs(l[i] - l[i - 1]), Math.abs(r[i] - r[i - 1]));
                    peak = Math.max(peak, magnitude);
                    if (i > l.length - rate * 0.24) rest = Math.max(rest, magnitude);
                    energy += (l[i] ** 2 + r[i] ** 2) / 2;
                    if ((i + 1) % (rate / 10) === 0) {
                        loudest = Math.max(loudest, Math.sqrt(energy / (rate / 10)));
                        energy = 0;
                    }
                    samples[2 * i] = Math.round(32767 * l[i]);
                    samples[2 * i + 1] = Math.round(32767 * r[i]);
                }
                const result = { peak, jump, loudest, maxLive, live, rest };
                if (
                    !peak ||
                    peak > 0.431 * master.gain.value ||
                    rest > 0.0001 ||
                    live ||
                    maxLive > 24
                )
                    throw new Error(JSON.stringify({ name, ...result }));
                const bytes = new Uint8Array(samples.buffer);
                for (let i = 0; i < bytes.length; i += 32768)
                    await window.pcm(btoa(String.fromCharCode(...bytes.subarray(i, i + 32768))));
                return result;
            },
            { name, seconds },
        );
        execFileSync(
            'ffmpeg',
            [
                '-loglevel',
                'error',
                '-y',
                '-threads',
                '1',
                '-f',
                's16le',
                '-ar',
                '24000',
                '-ac',
                '2',
                '-i',
                '-',
                '-ar',
                '44100',
                '-b:a',
                '160k',
                resolve(out, 'kids-' + name + '.mp3'),
            ],
            { input: Buffer.concat(blocks) },
        );
        if (name === 'five')
            execFileSync('ffmpeg', [
                '-loglevel',
                'error',
                '-y',
                '-ss',
                '280',
                '-i',
                resolve(out, 'kids-five.mp3'),
                '-c:a',
                'copy',
                resolve(out, 'kids-sleep.mp3'),
            ]);
        console.log(name, report);
    }
} finally {
    await browser.close();
}
