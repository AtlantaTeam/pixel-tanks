import type { TMenuLayout } from '../../menu-scene/composition';
import { ridgeHeights } from '../../menu-scene/composition';
import { computeSceneLight } from '../../scene-light';
import { TerrainLayer } from '../terrain-layer';
import { surface } from '../pixel-art';
import type { TWorldArt } from './t-world-art';

/** Витрина использует тот же материал и тот же свет, что бой. Точки опоры
 * оставляем на местах кнопок гаража и пробного выстрела. */
export function worldPreview(
    layout: TMenuLayout,
    art: TWorldArt,
    sheet: HTMLImageElement,
    reduced: boolean,
) {
    const { width, height, ridge, hull, playerX } = layout;
    const heights = ridgeHeights(layout);
    const stage = art.stage({
        seed: 'ridge::' + art.world,
        width,
        height,
        reduced,
        sky: 'night',
        zone: { top: 0, height },
        menu: layout,
    });
    for (let i = 0; i < width; i++) {
        const d = Math.min(i, width - i) - playerX;
        if (art.world === 'city') {
            const tier = d < hull * 0.43 ? 0 : 1 + Math.floor((d - hull * 0.43) / (hull * 0.265));
            heights[i] = height - ridge - Math.round(Math.min(height * 0.21, tier * hull * 0.18));
        } else if (Math.abs(d) > hull * 0.38) {
            heights[i] += Math.round(hull * (0.032 * Math.sin(i / 15) + 0.018 * Math.cos(i / 6)));
        }
    }
    const layer = new TerrainLayer(sheet, computeSceneLight(3), 0);
    layer.setMaterial(stage);
    const field = surface(width, height);
    layer.draw(field, width, height, {
        heights,
        fallingFrom: -1,
        fallingTo: -1,
        darkenCraters() {},
    });
    const shade = field.createLinearGradient(0, ridge, 0, height);
    shade.addColorStop(0, '#07041900');
    shade.addColorStop(0.55, '#0704197a');
    shade.addColorStop(1, '#030518fa');
    field.globalCompositeOperation = 'source-atop';
    field.fillStyle = shade;
    field.fillRect(0, ridge, width, height - ridge);
    let flash = 0,
        origin = 0;
    return {
        background(
            ctx: CanvasRenderingContext2D,
            time: number,
            pulse: number,
            blast: number,
            x: number,
        ) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(stage.sky, -16, -16);
            flash = blast;
            origin = x;
            stage.animate(ctx, time / 1000, 0.37, pulse, flash, x);
        },
        foreground(ctx: CanvasRenderingContext2D, time: number) {
            ctx.drawImage(field.canvas, 0, 0);
            stage.foreground?.(ctx, heights, time / 1000, flash, origin);
        },
    };
}
