import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { format } from 'prettier';

// Короткая подложка для первого отображения даже до прихода WebP.
// Размеры подобраны под одно и то же расположение букв и машин в каждом формате.
export async function makeFirstFrame() {
    const css = [
        '/* Собрано scripts/home/render.mjs */',
        '.poster { background-size: 100% 100%; }',
    ];
    for (const [id, width, media] of [
        ['landscape', 260, ''],
        ['wide', 290, '(min-aspect-ratio: 2/1)'],
        ['portrait', 184, '(max-aspect-ratio: 49/50)'],
        ['phone', 150, '(max-aspect-ratio: 3/5)'],
    ]) {
        const image = await sharp('public/home/' + id + '.webp')
            .resize(width)
            .webp({ quality: 43 })
            .toBuffer();
        const rule = `.poster { background-image: url("data:image/webp;base64,${image.toString('base64')}"); }`;
        css.push(media ? `@media ${media} {\n    ${rule}\n}` : rule);
    }
    await writeFile(
        'src/views/main-page/first-frame.module.css',
        await format(css.join('\n'), { parser: 'css', tabWidth: 4, singleQuote: true }),
    );
}
