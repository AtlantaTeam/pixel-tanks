import type { EBotReplyCategory } from '@/entities/bot-messages';
import type { TTankSkin } from '@/entities/tank-skins';
import type { TLocale, TWorld } from '@/shared/model';
import type { TArenaZone } from '../../arena-insets';
import type { TExplosionSilhouette } from '../../explosion-sprite';
import type { TMenuLayout } from '../../menu-scene/composition';
import type { TPrecipPreset } from '../../precipitation';
import type { TSkyPresetId } from '../../sky-preset';
import type { Tank } from '../../tank';
import type { TArmor } from '../armor';
import type { TankMotion } from '../tank-motion';
import type { TExpression } from '../tank-face';

export type TStage = {
    seed: string | number;
    width: number;
    height: number;
    zone: TArenaZone;
    sky: TSkyPresetId;
    reduced: boolean;
    weather?: TPrecipPreset;
    menu?: TMenuLayout;
};

type TContext = CanvasRenderingContext2D;

export type TBackdrop = {
    sky: HTMLCanvasElement;
    // Небо остаётся в экранных координатах. Порода, её освещение
    // и обломки движутся с камерой. Полёт и высоты задаёт только бой.
    animate(
        ctx: TContext,
        seconds: number,
        wind: number,
        pulse: number,
        flash: number,
        x: number,
    ): void;
    column(
        image: ImageData,
        x: number,
        offset: number,
        top: number,
        depth: number,
        slope: number,
    ): void;
    foreground?(
        ctx: TContext,
        heights: readonly number[],
        seconds: number,
        flash: number,
        x: number,
    ): void;
};

export type TCostume =
    | {
          paint(ctx: TContext, tank: Readonly<Tank>, pose: Readonly<TankMotion>): void;
          portrait(ctx: TContext, face: TExpression): void;
      }
    | {
          trim?: HTMLCanvasElement;
      };

export type TPayloadArt = {
    sprite: HTMLCanvasElement;
    light: HTMLCanvasElement;
    tint: string;
    glint: string;
};

export type TOrdnance = {
    rounds?: Record<TExplosionSilhouette, TPayloadArt>;
    shards: HTMLCanvasElement[];
    gravity: number;
    smoke: HTMLCanvasElement[];
    flame: HTMLCanvasElement;
    heat: HTMLCanvasElement;
    spark: string;
    // Ноль времени — касание реального очага. Урона от кольца нет.
    burst(
        ctx: TContext,
        age: number,
        radius: number,
        kind: TExplosionSilhouette,
        reduced: boolean,
        sparse: boolean,
    ): void;
};

export type TWorldArt = {
    world: TWorld;
    stage(options: TStage): TBackdrop;
    costume(colors: TArmor, skin: TTankSkin, enemy: boolean, human: boolean): TCostume;
    armory(): TOrdnance;
    comment(mood: EBotReplyCategory, shot: number, team: boolean, locale: TLocale): string;
    closing(enemy: boolean, locale: TLocale): string;
};
