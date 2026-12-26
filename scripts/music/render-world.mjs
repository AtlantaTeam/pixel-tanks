// Проверяет граф Web Audio и пишет примеры прямо из игровых инструментов.
// node scripts/music/render-world.mjs [weapons weather terminator workshop battle finale]
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const out = resolve('.wow/music');
await mkdir(out, { recursive: true });
const { outputFiles } = await build({
    stdin: {
        contents: `
        export * from './src/shared/lib/audio/music-set';
        export * from './src/shared/lib/audio/battle-adapter';
        export * from './src/shared/lib/audio/music-mixer';
        export { TRACKS, HOME } from './src/shared/lib/audio/music';
    `,
        resolveDir: process.cwd(),
    },
    write: false,
    bundle: true,
    format: 'iife',
    globalName: 'pt',
});
const browser = await chromium.launch();
try {
    const page = await browser.newPage();
    await page.route('http://music.test/**', async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<html></html>' });
        if (!/^\/audio\/dj\/acid-[a-z]+\.mp3$/.test(path)) return route.abort();
        await route.fulfill({ body: await readFile('public' + path), contentType: 'audio/mpeg' });
    });
    await page.goto('http://music.test/');
    await page.addScriptTag({ content: outputFiles[0].text });
    let blocks = [];
    await page.exposeFunction('pcm', (chunk) => blocks.push(Buffer.from(chunk, 'base64')));
    const durations = {
        weapons: 20,
        weather: 26,
        terminator: 9,
        workshop: 12,
        battle: 24,
        finale: 10,
    };
    for (const [name, duration] of Object.entries(durations)) {
        if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue;
        blocks = [];
        const report = await page.evaluate(
            async ({ name, duration }) => {
                const rate = 48000;
                const ctx = new OfflineAudioContext(2, duration * rate, rate);
                let live = 0,
                    peakLive = 0;
                // Учитываем и источники, ожидающие отложенного старта.
                for (const method of ['createOscillator', 'createBufferSource']) {
                    const create = ctx[method].bind(ctx);
                    ctx[method] = () => {
                        const node = create();
                        live++;
                        peakLive = Math.max(live, peakLive);
                        node.addEventListener(
                            'ended',
                            () => {
                                live--;
                            },
                            { once: true },
                        );
                        return node;
                    };
                }
                const set = new pt.MusicSet();
                const sum = pt.musicBus(ctx.destination, 0.82, 0.94);
                const fx = ctx.createGain();
                fx.gain.value = 0.8;
                fx.connect(sum);
                const backing = ctx.createGain();
                backing.connect(sum);
                set.world.connect(fx, backing.gain);
                const scene = { ...pt.HOME, place: 'battle' };
                set.locate(scene);
                let music;
                const events = [];
                const at = (time, fn) => events.push([time, fn]);
                const send = (time, event) =>
                    at(time, () => {
                        pt.battleMusic(event, set);
                        if (music) {
                            if (event.type === 'shot')
                                music.event(
                                    {
                                        type: 'shot',
                                        seconds: event.flightMs / 1000,
                                        weapon: event.weapon,
                                    },
                                    ctx.currentTime,
                                );
                            if (event.type === 'explosion' && event.focus === 0)
                                music.event(
                                    { type: 'impact', weapon: event.weapon },
                                    ctx.currentTime,
                                );
                            if (event.type === 'turn')
                                music.event(
                                    { type: event.side === 'player' ? 'aim' : 'bot' },
                                    ctx.currentTime,
                                );
                        }
                    });
                const shots = [];
                const shot = (time, weapon, seconds, from = 0.24, to = 0.72) => {
                    send(time, {
                        type: 'shot',
                        weapon,
                        x: from,
                        width: 1,
                        flightMs: seconds * 1000,
                    });
                    shots.push({ t: time + seconds, weapon });
                    send(time + seconds, { type: 'explosion', weapon, focus: 0, x: to, width: 1 });
                    if (weapon === 'cluster') {
                        send(time + seconds + 0.26, {
                            type: 'explosion',
                            weapon,
                            focus: 1,
                            x: to - 0.08,
                            width: 1,
                        });
                        send(time + seconds + 0.45, {
                            type: 'explosion',
                            weapon,
                            focus: 2,
                            x: to + 0.08,
                            width: 1,
                        });
                    }
                };
                const speak = (time, mood, text) => send(time, { type: 'reply', mood, text });
                if (name === 'weapons') {
                    ['high-explosive', 'heavy', 'cluster', 'digger'].forEach((weapon, i) =>
                        shot(0.3 + i * 5, weapon, 1.67),
                    );
                } else if (name === 'finale') {
                    for (const [i, outcome] of ['victory', 'defeat', 'draw'].entries()) {
                        const t = 0.15 + i * 3.2;
                        at(t, () => set.locate(scene));
                        send(t + 0.08, { type: 'knockout', outcome });
                        send(t + 2.73, { type: 'end', outcome });
                    }
                } else if (name === 'weather') {
                    send(0.1, { type: 'wind', wind: 0.003 });
                    send(2.4, { type: 'wind', wind: 0.01 });
                    send(4.5, { type: 'wind', wind: -0.01 });
                    at(6.6, () => set.locate({ ...scene, sky: 'night' }));
                    send(6.8, { type: 'wind', wind: -0.003 });
                    send(11.9, { type: 'water', proximity: 1 });
                    at(16.5, () => set.locate({ ...scene, weather: 'rain' }));
                    send(16.6, { type: 'wind', wind: 0.005 });
                    send(20.3, { type: 'move', delta: 150, slope: 0.38 });
                    send(21.57, { type: 'move', delta: 0, slope: 0.03 });
                    send(22.45, { type: 'move', delta: -150, slope: -0.57 });
                    send(23.84, { type: 'move', delta: 0, slope: -0.41 });
                    at(24.6, () => set.world.setEnabled(false));
                    send(25, { type: 'shot', weapon: 'heavy', flightMs: 540 });
                } else if (name === 'terminator') {
                    speak(0.35, 'happy', 'Ура! В яблочко! Вот это выстрел!');
                    speak(3.12, 'angry', 'Ну всё, сейчас ты у меня получишь!');
                    speak(6, 'sarcasm', 'А ты точно в меня целился?');
                } else if (name === 'workshop') {
                    send(0.24, { type: 'drone', stage: 'buzz' });
                    send(2.23, { type: 'drone', stage: 'dive' });
                    send(2.92, { type: 'drone', stage: 'down' });
                    send(5.2, { type: 'cover', stage: 'build' });
                    send(7.2, { type: 'cover', stage: 'crack' });
                    send(8.7, { type: 'cover', stage: 'collapse' });
                } else {
                    const info = pt.TRACKS.acid;
                    const buffers = await Promise.all(
                        pt.LAYERS.map(async (layer) => {
                            const res = await fetch(info.file.replace('{layer}', layer));
                            return ctx.decodeAudioData(await res.arrayBuffer());
                        }),
                    );
                    const channel = ctx.createGain();
                    channel.gain.value = info.gain;
                    channel.connect(pt.musicBus(backing));
                    music = new pt.MusicMixer(channel, 0, info.bpm, buffers);
                    music.scene(scene, 0);
                    set.locate({ ...scene, sky: 'night' });
                    send(0.08, { type: 'wind', wind: 0.006 });
                    send(2.3, { type: 'move', delta: 150, slope: 0.29 });
                    send(3.55, { type: 'move', delta: 0 });
                    send(3.86, { type: 'turn', side: 'player' });
                    shot(6.4, 'high-explosive', 1.8);
                    speak(8.22, 'angry', 'Осторожнее! Краску поцарапал!');
                    send(10.2, { type: 'turn', side: 'enemy', wind: -0.006 });
                    shot(11.55, 'cluster', 2.08, 0.72, 0.26);
                    speak(13.71, 'happy', 'Как тебе мой фейерверк?');
                    send(15.8, { type: 'turn', side: 'player' });
                    shot(18.14, 'heavy', 1.98);
                    speak(20.15, 'sarcasm', 'А попал бы — было бы обидно.');
                    at(22.9, () => {
                        pt.glide(channel.gain, 0, ctx.currentTime, 0.075);
                        music.stop(23.55);
                    });
                }
                at(duration - 0.38, () => set.world.leave());
                const tasks = events.map(([time, fn]) =>
                    ctx.suspend(time).then(() => {
                        fn();
                        return ctx.resume();
                    }),
                );
                const [audio] = await Promise.all([ctx.startRendering(), ...tasks]);
                const l = audio.getChannelData(0),
                    r = audio.getChannelData(1);
                const samples = new Int16Array(2 * l.length);
                let peak = 0,
                    jump = 0;
                for (let i = 0; i < l.length; i++) {
                    peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
                    if (i)
                        jump = Math.max(jump, Math.abs(l[i] - l[i - 1]), Math.abs(r[i] - r[i - 1]));
                    samples[i * 2] = Math.round(32767 * l[i]);
                    samples[i * 2 + 1] = Math.round(32767 * r[i]);
                }
                function rms(channel, from, to) {
                    const start = Math.round(from * rate),
                        end = Math.round(to * rate);
                    let sum = 0;
                    for (let i = start; i < end; i++) sum += channel[i] ** 2;
                    return Math.sqrt(sum / (end - start));
                }
                const rest = Math.max(
                    rms(l, duration - 0.18, duration),
                    rms(r, duration - 0.18, duration),
                );
                const gaps = shots.map(({ t, weapon }) => ({
                    weapon,
                    level: Math.max(rms(l, t - 0.044, t - 0.008), rms(r, t - 0.044, t - 0.008)),
                }));
                const badGap = gaps.some(({ weapon, level }) =>
                    weapon === 'heavy' ? level > 0.001 : music && level < 0.005,
                );
                if (name === 'finale') {
                    for (const t of [0.23, 3.43, 6.63]) {
                        for (const dt of [0.2, 1.386, 1.731, 1.906]) {
                            const start = t + dt;
                            if (rms(l, start, start + 0.065) + rms(r, start, start + 0.065) < 0.01)
                                throw new Error('Потерян звук башни на ' + start);
                        }
                    }
                }
                if (name === 'weather') {
                    if (
                        rms(l, 2.95, 4.36) <= rms(r, 2.95, 4.36) ||
                        rms(l, 5.5, 6.45) >= rms(r, 5.5, 6.45)
                    )
                        throw new Error('Ветер не развернулся');
                    if (rms(l, 24.9, 25.6) + rms(r, 24.9, 25.6) > 1e-5)
                        throw new Error('Выключенные эффекты слышны');
                }
                if (peak >= 0.99 || rest > 1e-5 || badGap)
                    throw new Error(JSON.stringify({ name, peak, rest, gaps }));
                const bytes = new Uint8Array(samples.buffer);
                for (let i = 0; i < bytes.length; i += 32768)
                    await window.pcm(btoa(String.fromCharCode(...bytes.subarray(i, i + 32768))));
                if (live) throw new Error('Не завершились источники: ' + live);
                return { peak, jump, rest, gaps, peakLive, live };
            },
            { name, duration },
        );
        // Соло для прослушивания поднимаем общим линейным коэффициентом,
        // в примере с музыкой сохраняем игровое соотношение.
        const gain = name === 'battle' ? 0.89 : Math.min(8, 0.79 / report.peak);
        execFileSync(
            'ffmpeg',
            [
                '-v',
                'error',
                '-y',
                '-f',
                's16le',
                '-ar',
                '48000',
                '-ac',
                '2',
                '-i',
                '-',
                '-af',
                'volume=' + gain,
                '-b:a',
                '192k',
                resolve(out, 'world-' + name + '.mp3'),
            ],
            { input: Buffer.concat(blocks) },
        );
        console.log(name, { ...report, gain });
    }
} finally {
    await browser.close();
}
