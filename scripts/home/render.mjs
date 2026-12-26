// Материалы первого кадра берутся из той же сцены и того же атласа, что в меню.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { makeFirstFrame } from './first-frame.mjs';

await mkdir('public/home', { recursive: true });
// Силуэт знака хранится в координатах исходной обложки 1672×940.
// Подложка и буквы на всех разрешениях совпадают с картой фрагментов Salvo.
const { source, region, outline } = JSON.parse(
    await readFile(new URL('./cover.json', import.meta.url), 'utf8'),
);
const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${region.width}" height="${region.height}"><polygon transform="translate(-${region.left},-${region.top})" fill="white" points="${outline}"/></svg>`,
);
const cropped = await sharp(source).extract(region).png().toBuffer();
await sharp(cropped)
    .ensureAlpha()
    .composite([{ input: mask, blend: 'dest-in' }])
    .webp({ quality: 94, alphaQuality: 100 })
    .toFile('public/home/wordmark.webp');
const { outputFiles } = await build({
    stdin: {
        contents: `
        export {MenuArt} from './src/features/game-engine/lib/menu-scene/menu-art';
        export {makeTankArt} from './src/features/game-engine/lib/wow/tank-art';
        export {getTankSkinById} from './src/entities/tank-skins/tank-skins.data';
    `,
        resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'iife',
    globalName: 'pt',
    write: false,
});
const browser = await chromium.launch();
try {
    const page = await browser.newPage();
    await page.route('http://scene.test/**', async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/')
            return route.fulfill({
                contentType: 'text/html',
                body: '<html lang="ru"><body></body></html>',
            });
        if (
            !/^\/(game\/hero-parts\.png|home\/wordmark\.webp|fonts\/montserrat-(latin|cyrillic)\.woff2)$/.test(
                path,
            )
        )
            return route.abort();
        await route.fulfill({ body: await readFile('public' + path) });
    });
    await page.goto('http://scene.test/');
    await page.addScriptTag({ content: outputFiles[0].text });
    for (const [kind, w, h] of [
        ['phone', 780, 1688],
        ['portrait', 900, 1200],
        ['landscape', 1536, 900],
        ['wide', 1200, 555],
        ['share-ru', 1200, 630],
        ['share-en', 1200, 630],
        ['icon', 192, 192],
    ]) {
        const png = await page.evaluate(
            async ({ kind, w, h }) => {
                const load = async (path) => {
                    const img = new Image();
                    img.src = path;
                    await img.decode();
                    return img;
                };
                const [sheet, logo] = await Promise.all([
                    load('/game/hero-parts.png'),
                    load('/home/wordmark.webp'),
                ]);
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                if (kind === 'icon') {
                    const turret = pt.makeTankArt(
                        sheet,
                        false,
                        pt.getTankSkinById('classic-verdant'),
                    ).turret;
                    ctx.fillStyle = '#0c1123';
                    ctx.beginPath();
                    ctx.roundRect(2, 2, 188, 188, 38);
                    ctx.fill();
                    ctx.save();
                    ctx.clip();
                    ctx.imageSmoothingEnabled = false;
                    ctx.drawImage(turret, 56, 4, 94, 76, -26, -5, 248, 203);
                    ctx.restore();
                    ctx.strokeStyle = '#b9fe59';
                    ctx.lineWidth = 7;
                    ctx.stroke();
                } else {
                    const art = new pt.MenuArt(sheet, logo, false);
                    const promo = kind.startsWith('share');
                    art.resize(w, promo ? 730 : h);
                    if (promo) ctx.translate(0, -38);
                    art.draw(ctx, 0, 0);
                    if (kind.startsWith('share')) {
                        const ru = kind.endsWith('ru');
                        for (const subset of ['latin', 'cyrillic']) {
                            const font = new FontFace(
                                'Mont',
                                'url(/fonts/montserrat-' + subset + '.woff2)',
                                { weight: '100 900' },
                            );
                            document.fonts.add(await font.load());
                        }
                        art.draw(ctx, 1820, 0);
                        art.draw(ctx, 2350, 0.34);
                        ctx.resetTransform();
                        const title = ru ? 'ТАНКОВАЯ ДУЭЛЬ' : 'TANK DUEL';
                        ctx.font = 'italic 950 43px Mont, sans-serif';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        const half = Math.ceil(ctx.measureText(title).width / 2) + 45;
                        ctx.translate(600, 555);
                        const plate = (size, base, fill) => {
                            ctx.fillStyle = fill;
                            ctx.beginPath();
                            ctx.moveTo(-size + 11, -base);
                            ctx.lineTo(size - 11, -base);
                            ctx.lineTo(size, -base + 11);
                            ctx.lineTo(size, base - 11);
                            ctx.lineTo(size - 11, base);
                            ctx.lineTo(-size + 11, base);
                            ctx.lineTo(-size, base - 11);
                            ctx.lineTo(-size, -base + 11);
                            ctx.fill();
                        };
                        const metal = ctx.createLinearGradient(0, -38, 0, 38);
                        metal.addColorStop(0, '#556389');
                        metal.addColorStop(0.21, '#242b45');
                        metal.addColorStop(1, '#0c1022');
                        plate(half + 4, 42, '#080918');
                        plate(half, 38, '#f38931');
                        plate(half - 3, 35, metal);
                        ctx.fillStyle = '#ffbd47';
                        ctx.fillRect(-half + 13, -4, 8, 8);
                        ctx.fillRect(half - 21, -4, 8, 8);
                        ctx.fillStyle = '#05091a';
                        ctx.fillText(title, 0, 6);
                        ctx.fillStyle = '#fff0bd';
                        ctx.fillText(title, 0, 2);
                    }
                }
                return canvas.toDataURL('image/png').split(',')[1];
            },
            { kind, w, h },
        );
        const data = Buffer.from(png, 'base64');
        if (kind === 'icon') {
            await writeFile('public/home/icon.png', data);
            const icons = await Promise.all(
                [16, 32, 48, 64].map((size) => sharp(data).resize(size).png().toBuffer()),
            );
            const header = Buffer.alloc(6 + 16 * icons.length);
            header.writeUInt16LE(1, 2);
            header.writeUInt16LE(icons.length, 4);
            let offset = header.length;
            icons.forEach((icon, i) => {
                const start = 6 + i * 16;
                header[start] = header[start + 1] = [16, 32, 48, 64][i];
                header.writeUInt16LE(1, start + 4);
                header.writeUInt16LE(32, start + 6);
                header.writeUInt32LE(icon.length, start + 8);
                header.writeUInt32LE(offset, start + 12);
                offset += icon.length;
            });
            await writeFile('public/favicon.ico', Buffer.concat([header, ...icons]));
        } else if (kind.startsWith('share')) {
            await sharp(data)
                .jpeg({ quality: 90, chromaSubsampling: '4:4:4' })
                .toFile('public/home/' + kind + '.jpg');
        } else {
            await sharp(data)
                .webp({ quality: 84 })
                .toFile('public/home/' + kind + '.webp');
        }
        console.log('Готово', kind, w, h);
    }
} finally {
    await browser.close();
}

await makeFirstFrame();
