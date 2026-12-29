// Запись прямо через игровой микшер в Chromium. Файлы игрока и Андрея не читаем.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const out = resolve('.wow/music');
await mkdir(out, { recursive: true });
const code = await build({
    stdin: {
        contents: `export * from './src/shared/lib/audio/music-mixer';
                   export * from './src/shared/lib/audio/music';
                   export * from './src/shared/lib/audio/music-clock';`,
        resolveDir: process.cwd(),
    },
    write: false,
    format: 'iife',
    globalName: 'audio',
    bundle: true,
});
const browser = await chromium.launch();
try {
    const page = await browser.newPage();
    await page.route('http://music.test/**', async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<html></html>' });
        if (!/^\/audio\/dj\/[a-z-]+\.mp3$/.test(path)) return route.abort();
        await route.fulfill({ body: await readFile('public' + path), contentType: 'audio/mpeg' });
    });
    await page.goto('http://music.test/');
    await page.addScriptTag({ content: code.outputFiles[0].text });
    let chunks = [];
    await page.exposeFunction('savePcm', (data) => chunks.push(Buffer.from(data, 'base64')));
    const ids = await page.evaluate(() => audio.DJ_TRACKS);
    for (const id of [...ids, 'victory']) {
        if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) continue;
        chunks = [];
        const stats = await page.evaluate(async (id) => {
            const sr = 44100;
            const battle = id === 'victory';
            const ctx = new OfflineAudioContext(2, (battle ? 60 : 48) * sr, sr);
            const bus = audio.musicBus(ctx.destination);
            async function deck(id, time) {
                const track = audio.TRACKS[id];
                const buffers = await Promise.all(
                    audio.LAYERS.map(async (layer) => {
                        const res = await fetch(track.file.replace('{layer}', layer));
                        return ctx.decodeAudioData(await res.arrayBuffer());
                    }),
                );
                const channel = ctx.createGain();
                channel.gain.value = track.gain ?? 1;
                channel.connect(bus);
                return new audio.MusicMixer(channel, time, track.bpm, buffers);
            }
            const first = await deck(battle ? 'acid' : id, 0);
            let change;
            if (battle) {
                // Целый сценарий от первого прицела до светлой коды.
                const turn = (start, bot, seconds, weapon) => {
                    first.event({ type: bot ? 'bot' : 'aim' }, start);
                    const shot = start + (bot ? 2.4 : 4.65);
                    first.event({ type: 'shot', seconds, weapon }, shot);
                    first.event({ type: 'impact', weapon }, shot + seconds);
                };
                turn(4, false, 2.25, 'high-explosive');
                turn(13, true, 2.8, 'cluster');
                first.event({ type: 'drone' }, 19.5);
                turn(21, false, 1.8, 'digger');
                turn(30, true, 2.65, 'heavy');
                first.event({ type: 'health', low: true }, 35.1);
                first.event({ type: 'cover' }, 36.2);
                turn(38, false, 2.3, 'heavy');
                change = audio.nextBeat(first, 45.7);
                const finale = await deck('party', change);
                finale.event({ type: 'victory' }, change);
                audio.glide(first.output.gain, 0, change, 0.09);
                first.stop(change + 0.6);
                audio.glide(finale.output.gain, 0, 59, 0.18);
            } else {
                first.fill(48);
                audio.glide(first.output.gain, 0, 47.4, 0.115);
            }
            const pcm = await ctx.startRendering();
            const l = pcm.getChannelData(0),
                r = pcm.getChannelData(1);
            const data = new Int16Array(2 * l.length);
            let peak = 0;
            for (let i = 0; i < l.length; i++) {
                peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
                data[2 * i] = Math.round(l[i] * 32767);
                data[2 * i + 1] = Math.round(r[i] * 32767);
            }
            const raw = new Uint8Array(data.buffer);
            for (let i = 0; i < raw.length; i += 32768) {
                await window.savePcm(btoa(String.fromCharCode(...raw.subarray(i, i + 32768))));
            }
            // Контроль на выходе микшера до потерь MP3. Ищем скачок на
            // границе оборота или сведения и сравниваем с соседними атаками.
            const edges = change ? [change] : [32 * first.beat, 64 * first.beat];
            let jump = 0,
                near = 0;
            for (const edge of edges) {
                const pos = Math.round(edge * sr);
                for (const channel of [l, r]) {
                    for (let n = pos - 256; n <= pos + 256; n++) {
                        const diff = Math.abs(channel[n] - channel[n - 1]);
                        if (Math.abs(n - pos) <= 1) jump = Math.max(jump, diff);
                        else near = Math.max(near, diff);
                    }
                }
            }
            if (peak >= 1 || jump > near * 1.5 + 0.01) throw new Error('Скачок уровня на стыке');
            return { peak, change, jump, near };
        }, id);
        const pcm = Buffer.concat(chunks);
        execFileSync(
            'ffmpeg',
            [
                '-loglevel',
                'error',
                '-f',
                's16le',
                '-ar',
                '44100',
                '-ac',
                '2',
                '-i',
                '-',
                '-b:a',
                '192k',
                '-y',
                resolve(out, id + '.mp3'),
            ],
            { input: pcm, maxBuffer: 3000000 },
        );
        console.log(id, stats);
    }
} finally {
    await browser.close();
}
