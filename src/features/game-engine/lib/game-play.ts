import type { RefObject } from 'react';
import { FIELD } from './wow/field.messages';
import type { TShotStrip } from './wow/shot-strip';
import { DEFAULT_WORLD, EWeaponKind, otherPilot, type TVersus, type TWorld } from '@/shared/model';
import { PILOTS, teamGrumble } from './pilots.messages';
import { BattleEvents, deriveOutcome } from '../model/battle-events';
import { BattleSimulation, type TBattleConfig } from '../model/battle-simulation';
import { catchUp } from '../model/room-match';
import type { TRoomMove } from '@/entities/rooms';
import type { TShotResult } from './battle-round';
import type { TReplayV6, TReplayInsets } from '@/entities/replays';
import { launchDirection } from './battle-shot';
import { BATTLE_STEP_MS, weaponSlot } from '../model/battle-rules';
import { DAILY_SEED_PATTERN, MIN_BATTLE_SIZE, MAX_BATTLE_SIZE } from '@/shared/config';
import { floor, getDevicePixelRatio, toDevicePixels } from '@/shared/lib/canvas';
import { getAudioEngine } from '@/shared/lib/audio';
import type { TSeededRandom } from '@/shared/lib/random';
import type {
    TBattleEvent,
    TBattleEventSink,
    TBattleRules,
    TCoords,
    TLocale,
    TWeapon,
} from '@/shared/model';
import { pickBotReply, resolveBotReplyCategory, type TBotReply } from '@/entities/bot-messages';
import {
    DEFAULT_TANK_SKIN_ID,
    getTankSkinById,
    loadTankSkinImages,
    type TTankSkinId,
    type TTankSkinImages,
} from '@/entities/tank-skins';
import {
    computeArenaZone,
    EMPTY_ARENA_INSETS,
    type TArenaInsets,
    type TArenaZone,
} from './arena-insets';
import { loadSandImage } from './game-assets';
import { Ground } from './ground';
import { Tank } from './tank';
import { TANK_SHADOW_COLOR } from './tank-shadow';
import { Bullet } from './bullet';
import { generateWind } from './wind';
import { BULLET_GRAVITY, fillTrajectoryPreview, TRAJECTORY_PREVIEW_POINTS } from './bullet-physics';
import { formatAngle } from './format-angle';
import { ParticlePool, damageFlashBurst, groundBurst, groundColumnBurst } from './particle-pool';
import { weaponSpecFor } from './weapon-specs';
import type { WowScene } from './wow/wow-scene';
import { CameraShake } from './camera-shake';
import { SlowMotion } from './slow-motion';
import { BulletTrail } from './bullet-trail';
import { GhostTrail, ghostDashUnit } from './ghost-trail';
import { ENGINE_COLORS } from './engine-palette';
import { computeSceneLight, type TSceneLight } from './scene-light';
import type { TGameDebugRedraw } from './game-debug';
import { pickPrecipPreset, precipGroundTint, type TPrecipPreset } from './precipitation';
import {
    applyWindModifier,
    STORM_WIND_SHIFT_AFTER_SHOTS,
    stormShiftedWind,
    weatherModifierFor,
    type TWeatherModifier,
} from './weather-modifiers';
import { computeWorldScale, WORLD_UNITS } from './world-scale';
import { computeBarrelLabelAnchor } from './barrel-label-anchor';

/**
 * Ёмкости пула хватает на одновременный залп земли и вспышку урона. Максимальный
 * залп любого типа оружия плюс `damageFlash` укладывается в неё (issue #483,
 * проверено `particle-pool.test.ts`) — `emitBurst` молча обрезает по ёмкости.
 */
export const PARTICLE_CAPACITY = 96;

/** Запас очистки при сдвиге сцены во время тряски, CSS-пиксели. */
const SHAKE_CLEAR_PAD = 4;
/**
 * Запас полосы рельефа на толщину обводки контура: `Ground.renderLayer` рисует
 * силуэт линией шириной 2, то есть крайний столбец полосы красит и половину
 * соседнего. Без запаса на кромке осыпающейся воронки оставалась бы линия
 * прошлого кадра.
 */
const GROUND_STROKE_MARGIN = 1;
/** Базовый интервал шага симуляции (~66 к/с). Slow-mo растягивает его. */
const BASE_FRAME_INTERVAL_MS = BATTLE_STEP_MS;

/**
 * Пунктир сегмента направления (handoff: `stroke-dasharray:6 8`). Модульные
 * константы, а не литералы в кадре: `ctx.setLineDash` копирует массив, поэтому
 * переиспользуем один и тот же — никаких аллокаций в кадре (`.claude/rules/canvas.md`).
 */
const SEGMENT_DASH: readonly number[] = [6, 8];
const NO_DASH: readonly number[] = [];
/** Прозрачность у ствола (handoff: `opacity:.85`) — дуга затухает к концу от неё. */
const SEGMENT_OPACITY = 0.85;
/**
 * Дуга предпросмотра гаснет к концу: последний сегмент получает эту долю базовой
 * прозрачности (issue #475 «затухающая к концу»). Не в ноль — иначе хвост дуги
 * исчезает рывком.
 */
const ARC_TAIL_OPACITY_FACTOR = 0.12;
/** Скорость бегущего пунктира дуги (px/мс). Гасится при prefers-reduced-motion. */
const ARC_DASH_SPEED = 0.04;
/** Шрифт индикатора «угол·сила» у ствола. */

const BARREL_LABEL_FONT = '700 13px "JetBrains Mono", ui-monospace, monospace';

export type TTanksWeapons = {
    leftTankWeapons: TWeapon[];
    rightTankWeapons: TWeapon[];
};

export type TGameMode = 'idle' | 'fire' | 'angle' | 'move';

export type TGamePlayCallbacks = {
    /** Общий выход событий нового боя для сцены, музыки, HUD и статистики. */
    onBattleEvent?: TBattleEventSink;
    onMoveEnd?: () => void;
    onRisk?: (danger: boolean) => void;
    onBestShot?: (shot: TShotStrip) => void;
    onResult?: (result: TShotResult) => void;
    getLocale?: () => TLocale;
    effectsEnabled?: () => boolean;
    /**
     * Попадание снаряда в танк: снимает урон с HP задетой стороны (HP-модель, §2.5).
     * `x`/`y` — центр очага взрыва (`bullet.explosionCenterX/Y`, CSS-пиксели
     * контейнера канваса) — по ним `GameCanvas` кладёт всплывающее число урона
     * прямо над задетым танком (issue #549, §7.2 разбора #534).
     */
    onTankHit: (params: {
        hittedIsLeft: boolean;
        leftActive: boolean;
        power: number;
        x: number;
        y: number;
    }) => void;
    onGameOverCheck: (params: { leftWeapons: number; rightWeapons: number }) => void;
    onMovesChange: (delta: number) => void;
    onPowerChange: (delta: number) => void;
    onBotReply: (reply: TBotReply) => void;
    /**
     * Сообщает логический размер поля и инсеты safe-зоны, на которых стартовал бой
     * (CSS-пиксели). Живой бой пишет их в реплей — без размера И инсетов
     * воспроизведение получит другой рельеф (рельеф генерится внутри свободной
     * зоны, #454) и другой счёт (см. `@/entities/replays`). Инсеты — те, что были
     * активны в момент генерации рельефа: фидельность реплея гарантирована тем, что
     * записаны ровно они.
     */
    onFieldInit?: (size: { width: number; height: number; insets: TArenaInsets }) => void;
    /**
     * Сообщает ветер боя (px/тик², как `this.wind`) сразу после генерации при
     * старте боя — верхний HUD (ячейка ВЕТЕР, handoff «Состояние») держит его
     * в сторе, а не читает движок напрямую.
     */
    onWindInit?: (wind: number) => void;
    /**
     * Ветер боя изменился в середине партии (буря, #547): движок зовёт один раз,
     * когда пресет-буря меняет ветер после `STORM_WIND_SHIFT_AFTER_SHOTS` выстрелов.
     * HUD обновляет значение ветра и показывает плашку «ветер изменился» — смена
     * обязана быть видимым событием, иначе читается как баг (§7.8).
     */
    onWindChange?: (wind: number) => void;
    /**
     * Сообщает сторону, чей сейчас ход: один раз при старте боя (игрок всегда
     * первый) и на каждой передаче хода (`changeActiveTank`). Пилюля хода и
     * заморозка телеметрии на ходе бота (handoff «Состояние») читают это из
     * стора, а не гадают по `isFireMode`/`isActive` движка.
     */
    onTurnChange?: (turn: 'player' | 'enemy') => void;
    /**
     * Снаряд создан и полетел (`fire()`, и для игрока, и для бота) — HUD лочит
     * ввод и подписывает пилюлю «ВЫСТРЕЛ» (handoff «Лок ввода»).
     */
    onShotStart?: () => void;
    /**
     * Взрыв доигран, снаряд убран, ход передан (`moveBullet`) — HUD снимает
     * лок «ВЫСТРЕЛ». На добивании (isGameOver) этот колбэк не срабатывает:
     * движок замораживается раньше (см. `GameCanvas`, isOver), сцена застывает
     * на кадре добивания под модалкой — счёт остаётся честным «конец боя»,
     * а не мигает обратно в «аим».
     */
    onShotEnd?: () => void;
    onSceneFallback?: () => void;
};

/** Опции движка. `fixedLogicalSize` включает режим воспроизведения реплея. */
export type TGamePlayOptions = {
    controllers?: TBattleConfig['controllers'];
    restore?: readonly TRoomMove[];
    world?: TWorld;
    versus?: TVersus;
    playback?: boolean;
    /** Выбор правил независим от оформления. У старых кодов этого поля нет. */
    rules?: TBattleRules;
    wow?: boolean;
    /**
     * Фиксированный логический размер поля. Задан → движок ведёт всю физику в
     * этих пикселях независимо от размера canvas на экране (canvas вписывается
     * CSS-масштабированием), а resize не пересчитывает мир. Так реплей
     * воспроизводится один в один на любом устройстве.
     */
    fixedLogicalSize?: { width: number; height: number };
    /**
     * Скины танков (issue #481) — чисто отрисовочный выбор, на боевые параметры
     * не влияет (см. `tank-skin-parity.test.ts`). Левый — игрок (его выбор из
     * настроек), правый — бот (детерминированно от сида боя и палитры игрока,
     * `selectTankSkinForSeed`: палитра соперника всегда отлична от палитры игрока
     * ради цветового контраста «свой/чужой»).
     * Не заданы → `DEFAULT_TANK_SKIN_ID` для обоих (совместимость с прежним
     * поведением/тестами, которые GamePlay без скинов не создавали).
     */
    leftSkinId?: TTankSkinId;
    rightSkinId?: TTankSkinId;
    /**
     * Сид боя (#545) — для модели света сцены: пресет, положение светила, направление
     * тени, тонировка земли (`computeSceneLight`). Тот же сид получает и небо
     * (`SkyBackground`), поэтому свет в рельефном канвасе согласован с диском в канвасе
     * неба. Не задан → сцена без света (день, без теней/тона) — совместимость с
     * тестами/реплеем, которые сид не передают.
     */
    seed?: number | string;
    /**
     * Погода боя (#546/#547): пресет осадков от сида и его модификаторы ветра — снег
     * домножает ветер на 4/3, буря разворачивает его после третьего выстрела.
     *
     * `false` — вести бой БЕЗ модификаторов. Нужно реплею записей прошлых эпох: погоды
     * тогда не существовало, а выводится она из сида безусловно, поэтому воспроизведение
     * старой записи по новым правилам дало бы другой ветер, другие траектории и другой
     * исход примерно у четверти записей (снег и буря — ~27% сидов). Признак эпохи несёт
     * версия формата: `TReplay.weather` (v5 и выше).
     *
     * По умолчанию `true` — живой бой всегда с погодой.
     */
    weather?: boolean;
};

export class GamePlay {
    private prevTimestamp = 0;
    ctx: CanvasRenderingContext2D | null | undefined;
    canvasRef: RefObject<HTMLCanvasElement | null>;
    static images: { [p: string]: HTMLImageElement } = {};
    innerWidth: number;
    innerHeight: number;
    /**
     * Инсеты оверлеев (HUD сверху, палуба снизу), которыми они закрывают арену
     * (контракт safe-зоны, issue #453). Публикует их стор боя (`arenaInsets`),
     * доносит `GameCanvas` через `setArenaInsets`. По умолчанию пусто — движок
     * ведёт себя как раньше (зона = весь канвас), пока оверлеи не сообщили высоту.
     */
    arenaInsets: TArenaInsets = EMPTY_ARENA_INSETS;
    /**
     * Свободная (не закрытая оверлеями) зона арены — производная от `innerHeight`
     * и `arenaInsets` (см. `computeArenaZone`). Хранится как поле и пересчитывается
     * на изменение любого входа: смену инсетов (`setArenaInsets` — брейкпоинт,
     * safe-area) и ресайз/поворот (`fit` меняет `innerHeight`) — это движковый
     * контракт safe-зоны (#453).
     *
     * **Отрисовка это поле пока не читает.** Фактические потребители зоны выводят её
     * себе сами, не через `arenaZone`: рельеф — из инсетов чистой `computeTerrainHeights`
     * (`Ground`, #454), а клэмпы жеста/пузыря — из DOM-узла `zoneRef` в `GameCanvas`
     * (там доступны реальные высоты сверстанных оверлеев). Поле держим как единый
     * движковый источник зоны на случай, когда рисование само начнёт из него исходить;
     * тесты (`game-play.test.ts`) фиксируют его пересчёт.
     */
    arenaZone: TArenaZone = { top: 0, height: 0 };
    mousePos: TCoords | null;
    maxGameDifficulty = 5;
    gameDifficulty = 1;
    ground: Ground | undefined;
    leftTank: Tank | undefined;
    rightTank: Tank | undefined;
    bullet: Bullet | undefined;
    isFireMode = true;
    isAngleMode = false;
    isMoveMode = false;
    /**
     * Бой заморожен: конец боя по HP наступает при живых арсеналах (добивание),
     * о чём движок сам не знает (его `onGameOverCheck` — только про пустое оружие).
     * `GameCanvas` подписан на `isGameOver` стора и зовёт `stop()` — иначе за
     * открытой модалкой бот продолжал бы стрелять «в труп», а ввод игрока писал бы
     * пост-смертные ходы в реплей. Гейтит и цикл rAF, и обработчики ввода.
     */
    isOver = false;
    isPaused = false;
    private pausedAt = 0;
    private pausedMs = 0;
    private resizePending = false;
    simulation?: BattleSimulation;
    readonly world: TWorld;
    private readonly versus?: TVersus;
    private readonly playback: boolean;
    private readonly controllers?: TBattleConfig['controllers'];
    private readonly restore?: readonly TRoomMove[];
    private restoring = false;
    private readonly rules?: TBattleRules;
    private classicField?: { width: number; height: number; insets: TReplayInsets };
    private elapsed = 0;
    private readonly events = new BattleEvents((event) => {
        if (this.restoring) return;
        if (this.simulation) this.presentBattleEvent(event);
        if (this.wow && event.type === 'move') {
            const tank = event.side === 'player' ? this.leftTank : this.rightTank;
            this.callbacks.onBattleEvent?.({ ...event, slope: this.slope(tank) });
        } else if (event.type === 'end' && this.scene) {
            // Итог ждёт, пока сцена доиграет вылет башни и корону.
            this.ending = event;
        } else this.callbacks.onBattleEvent?.(event);
    });
    private ending?: TBattleEvent;
    /** Пунктирная линия прицела видна только во время оттяжки (тач-жест) */
    showAimPreview = false;
    /**
     * Подпись «угол·сила» у ствола БЕЗ дуги (issue #565): наведение мышью на
     * десктопе. Прежде это был DOM-чип у ствола (`desktop-hover-chip`), теперь —
     * та же canvas-подпись, что при жесте, только без дуги предпросмотра. Взаимно
     * исключается с `showAimPreview`: жест (тач) рисует дугу+подпись, hover (мышь) —
     * одну подпись; оба сразу не включаются (разные типы ввода).
     */
    showBarrelReadout = false;
    private readonly wow: boolean;
    private scene?: WowScene;
    private selectedKind = EWeaponKind.HighExplosive;
    private botKind?: EWeaponKind;
    private sceneDirty = false;

    selectCharge(kind: EWeaponKind) {
        if (this.selectedKind === kind) return;
        this.selectedKind = kind;
        this.sceneDirty = true;
    }

    getBattleRecord() {
        return this.simulation?.replay ?? this.classicReplay ?? undefined;
    }
    private inStep = false;
    private destroyed = false;
    allWeapons: TTanksWeapons;
    callbacks: TGamePlayCallbacks;
    private readonly audio = getAudioEngine();
    rafTimerId: number | undefined;
    private random: TSeededRandom;
    /** Режим воспроизведения: физика идёт в этом фиксированном размере. */
    private fixedLogicalSize?: { width: number; height: number };
    // Скины танков (issue #481) — только отрисовка, `Tank` не знает о них вовсе
    // (принимает готовые `HTMLImageElement`). Картинки грузятся/кэшируются
    // отдельно от `GamePlay.images` (там только общий для всех боёв `sand`),
    // потому что скин выбирается за бой, а не глобально для всего приложения.
    private readonly leftSkinId: TTankSkinId;
    private readonly rightSkinId: TTankSkinId;
    /**
     * Модель света сцены (#545): направление тени, тонировка земли, цвет подсветки
     * кромок — из сида боя, тем же, что и небо. `undefined` — сид не передан (сцена
     * без света, совместимость с тестами/реплеем).
     */
    private readonly sceneLight: TSceneLight | undefined;
    /**
     * Погодный пресет боя (#546) — из того же сида, что и небо/свет. Нужен только для
     * тонировки рельефа при `prefers-reduced-motion` (частицы осадков рисует отдельный
     * слой `PrecipitationLayer` над канвасом). `undefined` — сид не передан.
     */
    private readonly precipPreset: TPrecipPreset | undefined;
    /**
     * Числовые следствия погоды (#547): множитель ветра (снег), затемнение воронок
     * (дождь), смена ветра в середине боя (буря). Выводится из пресета боя — тот же
     * сид, поэтому реплей воспроизводит те же следствия. Нейтральный (без сида) →
     * бой как до #547.
     */
    private readonly weatherModifier: TWeatherModifier;
    /** Сид боя (#547) — из него выводится новый ветер бури (`stormShiftedWind`). */
    private readonly seed: number | string | undefined;
    /**
     * Новый ветер бури (#547), выведенный из сида: применяется один раз после
     * `STORM_WIND_SHIFT_AFTER_SHOTS` выстрелов. `undefined` — пресет не буря или сид
     * не передан (смены ветра нет). Считается в `initPaint`, когда известен базовый ветер.
     */
    private stormWind: number | undefined;
    /** Завершённых выстрелов боя (обе стороны) — таймер смены ветра бури (#547). */
    private completedShots = 0;
    /** Ветер бури уже сменён — смена одноразовая (#547). */
    private stormWindShifted = false;
    private leftSkinImages: TTankSkinImages | undefined;
    private rightSkinImages: TTankSkinImages | undefined;
    // Кто стрелял последним: isActive у обоих танков уже false к моменту разрешения
    // выстрела бота (см. animate — rightTank.isActive гасится до botFire), поэтому
    // для определения самострела/адресата реплики шутер фиксируется явно в fire().
    private lastShooterIsLeft = true;
    wind = 0;
    private resizeObserver: ResizeObserver | undefined;
    private resizeRafId: number | undefined;
    // Пул частиц взрыва: комья земли (промах) и вспышка урона (попадание в танк).
    // Живёт весь бой, объекты переиспользуются — аллокаций в кадре нет.
    private readonly particles: ParticlePool;
    // Screen shake (тряска сцены) и slow-mo (замедление времени) — «сочность»
    // удара. Оба чистые, детерминированы seed'ом движка. Смещение применяется
    // в fullRedraw, масштаб времени — в throttle игрового цикла.
    private readonly camera: CameraShake;
    private readonly slowMo: SlowMotion;
    // Затухающий след снаряда: точки следа сами очищают свой прошлый прямоугольник
    // (см. bullet-trail.ts), поэтому полёт снаряда не требует fullRedraw каждый кадр.
    private readonly trail: BulletTrail;
    // Цвет следа текущего снаряда (issue #483): держится за бой, чтобы хвост следа
    // догорал в цвете своего типа даже после того, как снаряд убран (`bullet` уже
    // undefined, а `trail.draw` ещё чистит/гасит точки несколько кадров).
    private trailColor: string = ENGINE_COLORS.primary;
    /**
     * Призрачная трасса прошлого выстрела (issue #543): своя — до конца
     * СЛЕДУЮЩЕГО своего выстрела (заменяется в `moveBullet` при каждом
     * его завершении), трасса бота — до конца ВАШЕГО хода (гасится тем же
     * местом, ровно когда свой выстрел долетел и ход уходит к боту).
     * Публичные (не private), как `bullet`/`ground` — тесты и отладка читают
     * состояние трасс напрямую.
     */
    readonly ownGhostTrail = new GhostTrail();
    readonly enemyGhostTrail = new GhostTrail();
    private readonly botTrail?: GhostTrail;
    private shotTrail = this.ownGhostTrail;
    // Отметка последнего кадра rAF: реальный dt для затухания shake/slow-mo,
    // считается КАЖДЫЙ кадр (в т.ч. пропущенные throttle'ом).
    private lastFrameTs = 0;
    // Тряска была в прошлом кадре — чтобы один раз «доосадить» сцену в базовое
    // положение, когда дрожание закончилось (иначе остаётся суб-пиксельный сдвиг).
    private wasShaking = false;
    /**
     * Ветка перерисовки последнего кадра — наружу через debug-хук
     * (`game-debug.ts`, issue #605). Не влияет на отрисовку: это факт О кадре,
     * за который цепляются эталонные кадры сцены, чтобы не сторожить «точечную
     * перерисовку» тремя косвенными признаками (частицы, тряска, снаряд).
     * Метка ставится ПЕРЕД точечным вызовом: `fullRedraw` перебивает её сам,
     * поэтому эскалация точечной ветки в полную (предпросмотр прицела,
     * `tankAreaRedraw`) отражается честно.
     */
    lastRedraw: TGameDebugRedraw = 'none';
    // Начало дуги предпросмотра (ствол) и её узлы: переиспользуются каждый кадр
    // драга вместо аллокации новых точек (правило .claude/rules/canvas.md).
    private previewAngle = NaN;
    private previewDirection?: ReturnType<typeof launchDirection>;
    private readonly aimArcFrom: TCoords = { x: 0, y: 0 };
    private readonly aimArcPoints: TCoords[] = Array.from(
        { length: TRAJECTORY_PREVIEW_POINTS },
        () => ({ x: 0, y: 0 }),
    );
    /**
     * Снимок `prefers-reduced-motion` на бой (как `CameraShake`): при `reduce`
     * пунктир дуги предпросмотра статичен — без бегущей анимации (критерий #475).
     * Смену системной настройки в середине боя осознанно не слушаем (нет teardown).
     */
    private readonly reducedMotion: boolean =
        typeof window !== 'undefined'
            ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
            : false;

    constructor(
        canvasRef: RefObject<HTMLCanvasElement | null>,
        allWeapons: TTanksWeapons,
        callbacks: TGamePlayCallbacks,
        random: TSeededRandom,
        fxRandom: TSeededRandom,
        options?: TGamePlayOptions,
    ) {
        this.random = random;
        this.rules = options?.rules;
        this.world = options?.world ?? DEFAULT_WORLD;
        this.versus = options?.versus;
        this.playback = !!options?.playback;
        this.controllers = options?.controllers;
        this.restore = options?.restore;
        if (this.versus?.mode === 'team') this.botTrail = new GhostTrail();
        this.fixedLogicalSize = options?.fixedLogicalSize;
        this.leftSkinId = this.versus
            ? PILOTS[this.versus.first].skin
            : (options?.leftSkinId ?? DEFAULT_TANK_SKIN_ID);
        this.rightSkinId =
            this.versus?.mode === 'duel'
                ? PILOTS[otherPilot(this.versus.first)].skin
                : (options?.rightSkinId ?? DEFAULT_TANK_SKIN_ID);
        this.sceneLight = options?.seed !== undefined ? computeSceneLight(options.seed) : undefined;
        // `weather: false` (реплей записи до #546/#547) — пресета нет вовсе, значит нет и
        // модификаторов: `weatherModifierFor(undefined)` отдаёт нейтральный.
        this.precipPreset =
            options?.weather !== false && options?.seed !== undefined
                ? pickPrecipPreset(options.seed)
                : undefined;
        this.weatherModifier = weatherModifierFor(this.precipPreset?.id);
        this.seed = options?.seed;
        this.wow = options?.wow === true;
        // Косметика (частицы, тряска) — на ОТДЕЛЬНОМ потоке random: CameraShake
        // берёт значения каждый кадр тряски, а число кадров зависит от FPS.
        // На общем потоке это недетерминированно сдвигало бы выборки бота
        // (botAiming) и ломало воспроизведение реплея на другой машине.
        this.particles = new ParticlePool(PARTICLE_CAPACITY, fxRandom);
        this.camera = new CameraShake(fxRandom);
        this.slowMo = new SlowMotion();
        this.trail = new BulletTrail();
        this.canvasRef = canvasRef;
        this.mousePos = null;
        this.allWeapons = allWeapons;
        this.callbacks = callbacks;
        if (this.fixedLogicalSize) {
            this.innerWidth = this.fixedLogicalSize.width;
            this.innerHeight = this.fixedLogicalSize.height;
        } else {
            const rect = canvasRef.current?.getBoundingClientRect() ?? { width: 1000, height: 700 };
            this.innerWidth = rect.width;
            this.innerHeight = rect.height;
        }
        this.recomputeArenaZone();
    }

    /**
     * Принимает инсеты оверлеев из стора (`GameCanvas` зовёт на каждой смене
     * `arenaInsets` — брейкпоинт, safe-area, фаза боя) и пересчитывает свободную
     * зону. Идемпотентна: те же инсеты дают ту же зону.
     *
     * **Рельеф намеренно НЕ перекладывается** на смену инсетов во время боя
     * (safe-зона, #454): рельеф генерится один раз в `initPaint` под инсеты,
     * активные тогда, и ровно они пишутся в реплей (`onFieldInit`). Перекладка на
     * лету рассинхронила бы живой бой с записью — нижний инсет штатно уменьшается
     * после первого выстрела (пропадает подсказка жеста, #451), палуба становится
     * ниже. Рельеф, сгенерированный под БОЛЬШИЙ стартовый инсет, при этом остаётся
     * выше укоротившейся палубы — танки видны, а запись воспроизводится один в один.
     * Инсеты приходят в движок до асинхронного `initPaint` (оверлеи публикуют их
     * синхронно на монтировании, спрайты грузятся сетью), поэтому рельеф рождается
     * уже в зоне без всякой перекладки.
     */
    setArenaInsets = (insets: TArenaInsets) => {
        if (this.simulation) return;
        this.arenaInsets = insets;
        this.recomputeArenaZone();
    };

    /** Пересчёт свободной зоны из текущих `innerHeight` и `arenaInsets`. */
    private recomputeArenaZone() {
        this.arenaZone = computeArenaZone(this.innerHeight, this.arenaInsets);
    }

    changeTankPosition = (delta: number) => {
        if (this.isPaused || this.isOver) return;
        if (!this.leftTank || !this.rightTank || !this.leftTank.isActive) return;
        if (this.simulation) {
            this.simulation.play({ kind: 'move', delta });
            return;
        }
        this.activateMode('move');
        const [activeTank] = this.getActiveAndTargetTanks(this.leftTank, this.rightTank);
        activeTank.dx = delta;
        this.callbacks.onMovesChange(-1);
        this.events.move('player', delta);
    };

    announceAim(weapon: TWeapon | null, active: boolean) {
        const tank = this.simulation?.activeTank ?? this.leftTank;
        if (!tank?.isActive || !weapon || this.isFireMode || this.isOver || this.isPaused) return;
        this.events.aim({
            active,
            side: this.simulation?.side ?? 'player',
            ...(this.versus ? { pilot: this.simulation?.pilot } : {}),
            angle: tank.gunpointAngle,
            power: tank.power,
            weapon: weapon.kind,
            slot: this.simulation
                ? weaponSlot(weapon)
                : this.allWeapons.leftTankWeapons.indexOf(weapon),
        });
    }

    // Управляется жестом «оттяни и отпусти»: показываем пунктир на время драга,
    // при скрытии форсируем fullRedraw — иначе хвост линии остаётся на песке
    // до следующей полной перерисовки (выстрел её не гарантирует сразу).
    setAimPreviewVisible = (visible: boolean) => {
        if (this.showAimPreview === visible) return;
        this.showAimPreview = visible;
        if (this.scene && this.simulation) this.sceneDirty = true;
        else if (!visible) this.fullRedraw();
    };

    /**
     * Показать/скрыть подпись «угол·сила» у ствола БЕЗ дуги (issue #565) — наведение
     * мышью на десктопе. Форсируем перерисовку в обе стороны: подпись выходит за
     * паддинг точечной перерисовки танка, поэтому и появление, и очистка требуют
     * `fullRedraw` (как `setAimPreviewVisible`), иначе хвост подписи остаётся на
     * песке до следующего полного кадра.
     */
    setBarrelReadoutVisible = (visible: boolean) => {
        if (this.showBarrelReadout === visible) return;
        this.showBarrelReadout = visible;
        if (this.scene && this.simulation) this.sceneDirty = true;
        else this.fullRedraw();
    };

    /**
     * Подпись у ствола без дуги (issue #565): считает активный танк, `isMax` и цвет
     * так же, как `drawAimPreview`, и рисует только подпись. Путь десктопного hover —
     * дуга там не нужна (падение не предсказываем, а направление уже даёт линия
     * прицела от мыши).
     */
    private drawBarrelReadoutOnly(ctx: CanvasRenderingContext2D) {
        if (!this.leftTank || !this.rightTank) return;
        const [activeTank] = this.getActiveAndTargetTanks(this.leftTank, this.rightTank);
        const isMax = activeTank.power >= activeTank.powerMax;
        const color = isMax ? ENGINE_COLORS.danger : ENGINE_COLORS.accent;
        this.drawBarrelReadout(ctx, activeTank, isMax, color);
    }

    /**
     * Предпросмотр траектории при жесте-рогатке (issue #475): пунктирная **дуга** от
     * ствола, посчитанная тем же кодом, что и полёт снаряда (`fillTrajectoryPreview`
     * → `advanceProjectile`), с учётом ветра боя. Показываем НЕ полёт до попадания, а
     * первые ~30–40% пути и затухаем к концу — довести прицел игрок обязан сам
     * (дуга, а не точка падения; вердикт handoff по п.3 из GDD сохранён). Рядом со
     * стволом — компактный индикатор «угол·сила», чтобы значения были у взгляда, а
     * не только в верхнем HUD. При `prefers-reduced-motion` пунктир статичен.
     *
     * Луч оттяжки, кольцо пальца и чип живут в DOM-оверлее (`ui/gesture-overlay`),
     * где доступны токены и текст; здесь — заякоренная на стволе дуга в canvas-координатах.
     *
     * Для v2 дуга начинается у дула. В классике начало дуги — точка крепления ствола (`gunpointX/gunpointY`), а не дульный срез
     * (`Tank.calcBulletStartPos` = gunpoint + длина ствола): дуга параллельно смещена
     * от истинной траектории на длину ствола (~35·scale px), направление и кривизна при
     * этом совпадают с полётом (тот же `advanceProjectile`, ветер и гравитация).
     */
    private drawAimPreview(ctx: CanvasRenderingContext2D) {
        if (!this.leftTank || !this.rightTank) return;
        const [activeTank] = this.getActiveAndTargetTanks(this.leftTank, this.rightTank);
        this.aimArcFrom.x = activeTank.gunpointX;
        this.aimArcFrom.y = activeTank.gunpointY;
        if (this.simulation) {
            if (this.previewAngle !== activeTank.gunpointAngle || !this.previewDirection) {
                this.previewAngle = activeTank.gunpointAngle;
                this.previewDirection = launchDirection(this.previewAngle);
            }
            const length = WORLD_UNITS.gunpointWidth * activeTank.scale;
            this.aimArcFrom.x += length * this.previewDirection.cos;
            this.aimArcFrom.y += length * this.previewDirection.sin;
        }
        const count = fillTrajectoryPreview(
            {
                direction: this.previewDirection,
                x: this.aimArcFrom.x,
                y: this.aimArcFrom.y,
                angle: activeTank.gunpointAngle,
                power: activeTank.power,
                wind: this.wind,
                // Та же гравитация, что и у реального снаряда (`Bullet.gravity`),
                // проброшена явно — дуга и полёт считают ускорение одним числом (#475).
                gravity: BULLET_GRAVITY,
                innerHeight: this.innerHeight,
                radius: WORLD_UNITS.bulletRadius * activeTank.scale,
            },
            this.aimArcPoints,
        );
        const isMax = activeTank.power >= activeTank.powerMax;
        const color = isMax ? ENGINE_COLORS.danger : ENGINE_COLORS.accent;

        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        // setLineDash копирует массив внутрь — модульная константа, без аллокации.
        ctx.setLineDash(SEGMENT_DASH as number[]);
        // Бегущий пунктир: смещение по времени кадра. При reduced-motion — 0 (статика).
        ctx.lineDashOffset = this.reducedMotion ? 0 : -(this.lastFrameTs * ARC_DASH_SPEED);
        // Дуга рисуется посегментно: каждый сегмент со своей прозрачностью — так дуга
        // затухает к концу (issue «затухающая к концу»), чего одним stroke не сделать.
        let prevX = this.aimArcFrom.x;
        let prevY = this.aimArcFrom.y;
        for (let i = 0; i < count; i++) {
            const t = count > 1 ? i / (count - 1) : 0;
            ctx.globalAlpha = SEGMENT_OPACITY * (1 - t * (1 - ARC_TAIL_OPACITY_FACTOR));
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(this.aimArcPoints[i].x, this.aimArcPoints[i].y);
            ctx.stroke();
            prevX = this.aimArcPoints[i].x;
            prevY = this.aimArcPoints[i].y;
        }
        ctx.setLineDash(NO_DASH as number[]);
        ctx.lineDashOffset = 0;
        ctx.restore();

        this.drawBarrelReadout(ctx, activeTank, isMax, color);
    }

    /**
     * Компактный индикатор «угол·сила» у ствола (issue #475): значения рядом со
     * взглядом игрока, а не только в верхней панели. Тёмная обводка под текстом —
     * читаемость на песке и небе. На максимуме силы — «МАКС» и цвет danger. Текст
     * на канвасе (не в DOM), потому что он заякорен точно на стволе в
     * canvas-координатах и живёт лишь во время прицеливания (жест или hover мышью).
     *
     * Якорь смещён ВДОЛЬ вектора выстрела (`gunpointAngle`, issue #565), а не строго
     * вверх: подпись уходит по прицелу от пальца-рогатки и читается как ярлык ствола,
     * а не «прямоугольник в небе» над танком.
     */
    private drawBarrelReadout(
        ctx: CanvasRenderingContext2D,
        activeTank: Tank,
        isMax: boolean,
        color: string,
    ) {
        const label = `${formatAngle(activeTank.gunpointAngle, this.versus?.mode === 'duel' && activeTank === this.rightTank)}° · ${isMax ? FIELD.maximum[this.callbacks.getLocale?.() ?? 'ru'] : activeTank.power}`;
        const { x, y } = computeBarrelLabelAnchor(
            activeTank.gunpointX,
            activeTank.gunpointY,
            activeTank.gunpointAngle,
            activeTank.scale,
        );
        ctx.save();
        ctx.font = BARREL_LABEL_FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
        // Половина ширины знака моноширинного шрифта 13 px с округлением
        // вверх. Не создаём TextMetrics на каждом кадре движения облаков.
        const labelY = this.scene
            ? this.scene.barrelReadoutY(activeTank, x, y, label.length * 4)
            : y;
        ctx.strokeText(label, x, labelY);
        ctx.fillStyle = color;
        ctx.fillText(label, x, labelY);
        ctx.restore();
    }

    changeTankPower = (delta: number) => {
        if (!this.leftTank || !this.rightTank || !this.leftTank.isActive) return;
        const [activeTank] = this.getActiveAndTargetTanks(this.leftTank, this.rightTank);
        if (
            activeTank.power + delta >= activeTank.powerMin &&
            activeTank.power + delta <= activeTank.powerMax
        ) {
            this.callbacks.onPowerChange(delta);
        }
    };

    loadImages = () => {
        if (this.ctx) {
            this.animate();
            return;
        }
        if (this.wow) {
            void this.loadScene();
            return;
        }
        this.loadClassicImages();
    };

    private async loadScene() {
        const sceneModule = await import('./wow/wow-scene').catch(() => undefined);
        if (this.destroyed) return;
        const [parts, art] = await Promise.all([
            sceneModule?.loadHeroParts(),
            sceneModule?.loadWorldArt(this.world),
        ]);
        if (this.destroyed) return;
        if (!sceneModule || !parts) {
            this.callbacks.onSceneFallback?.();
            this.loadClassicImages();
            return;
        }
        this.scene = new sceneModule.WowScene({
            art,
            seed: this.seed ?? 0,
            world: this.world,
            versus: this.versus,
            reduced: this.reducedMotion,
            parts,
            player: getTankSkinById(this.leftSkinId),
            enemy: getTankSkinById(this.rightSkinId),
            light: this.sceneLight,
            weather: this.precipPreset,
            captureComic: !!this.callbacks.onBestShot,
        });
        this.initPaint();
    }

    private loadClassicImages() {
        // Песок берём общим загрузчиком `loadSandImage` (`game-assets.ts`), а не
        // своим `new Image()` (ревью #585): там уже и ожидание `decode` (`load` —
        // это «байты пришли», а террейн рисуется по этому промису ровно один раз,
        // недекодированная текстура осталась бы пустой заливкой до ресайза), и
        // резолв на `error`, и модульный кеш промиса — повторный заход в бой не
        // грузит и не декодирует текстуру заново. Две копии этой семантики жили бы
        // ровно до первой правки одной из них.
        const sandLoaded = loadSandImage().then((img) => {
            GamePlay.images.sand = img;
        });

        // Скины (issue #481) грузятся/кэшируются отдельно от `GamePlay.images`
        // (см. `tank-skin-image-cache.ts`) — кэш общий на всё приложение по
        // skinId, повторный бой с тем же скином не пересобирает Image.
        void Promise.all([
            sandLoaded,
            loadTankSkinImages(this.leftSkinId),
            loadTankSkinImages(this.rightSkinId),
        ]).then(([, leftSkinImages, rightSkinImages]) => {
            if (this.destroyed) return;
            this.leftSkinImages = leftSkinImages;
            this.rightSkinImages = rightSkinImages;
            this.initPaint();
        });
    }

    // Подгоняет бэкинг-стор canvas под CSS-размер и devicePixelRatio.
    // innerWidth/innerHeight — ЛОГИЧЕСКИЕ (CSS) пиксели: вся физика и рисование
    // в них, а ctx масштабируется на dpr, поэтому картинка чёткая на ретине.
    // Возвращает true, если логический размер или бэкинг-стор изменились
    // (в обоих случаях нужна перерисовка сцены).
    fit = (): boolean => {
        const canvas = this.canvasRef.current;
        if (!canvas) return false;
        const dpr = getDevicePixelRatio();
        // Режим реплея: логический размер зафиксирован записью, экранный размер
        // canvas игнорируем — картинку в экран вписывает CSS (object-contain).
        let cssWidth: number;
        let cssHeight: number;
        if (this.fixedLogicalSize) {
            cssWidth = this.fixedLogicalSize.width;
            cssHeight = this.fixedLogicalSize.height;
        } else {
            const rect = canvas.getBoundingClientRect();
            cssWidth = floor(rect.width || canvas.offsetWidth || this.innerWidth);
            cssHeight = floor(rect.height || canvas.offsetHeight || this.innerHeight);
        }
        const backingWidth = toDevicePixels(cssWidth, dpr);
        const backingHeight = toDevicePixels(cssHeight, dpr);
        // Смена только dpr (перенос окна между мониторами, зум) меняет бэкинг-стор
        // при том же CSS-размере — canvas очищается, поэтому это тоже «изменение».
        const changed =
            this.innerWidth !== cssWidth ||
            this.innerHeight !== cssHeight ||
            canvas.width !== backingWidth ||
            canvas.height !== backingHeight;

        // Присваивание canvas.width/height сбрасывает контекст (transform → identity,
        // очистка), поэтому меняем только при реальном изменении и заново ставим базу.
        if (canvas.width !== backingWidth) canvas.width = backingWidth;
        if (canvas.height !== backingHeight) canvas.height = backingHeight;
        this.innerWidth = cssWidth;
        this.innerHeight = cssHeight;
        // Высота канваса могла измениться (ресайз/поворот) — свободная зона от неё
        // производна, пересчитываем вместе с логическим размером.
        this.recomputeArenaZone();
        if (this.ctx) {
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        return changed;
    };

    private observeResize = () => {
        const canvas = this.canvasRef.current;
        if (!canvas || typeof ResizeObserver === 'undefined' || this.resizeObserver) return;
        // Реагируем на resize окна и поворот телефона: коалесцируем в один rAF.
        this.resizeObserver = new ResizeObserver(() => {
            if (this.resizeRafId !== undefined) return;
            this.resizeRafId = requestAnimationFrame(() => {
                this.resizeRafId = undefined;
                this.applyResize();
            });
        });
        this.resizeObserver.observe(canvas);
    };

    private applyResize = () => {
        if (this.isPaused) {
            this.resizePending = true;
            return;
        }
        this.resizePending = false;
        if (!this.ctx || !this.ground || !this.leftTank || !this.rightTank) return;
        const prevWidth = this.innerWidth;
        const prevHeight = this.innerHeight;
        if (!this.fit()) return;
        if (prevWidth !== this.innerWidth || prevHeight !== this.innerHeight) {
            const worldScale = computeWorldScale(this.innerWidth);
            this.rescaleTerrainAndTanks(worldScale);
            this.rescaleBullet(prevWidth, prevHeight, worldScale);
        }
        // Даже при смене только dpr бэкинг-стор пересоздан (canvas очищен) —
        // перерисовка нужна безусловно.
        this.fullRedraw();
    };

    // Пересчитывает террейн под новый размер (Ground.resize — без RNG, форма и
    // детерминизм сохраняются) и переставляет танки пропорционально. Масштаб мира
    // (issue #455) считается один раз в applyResize и передаётся сюда, чтобы танки и
    // снаряд в полёте (rescaleBullet) масштабировались одним и тем же коэффициентом.
    private rescaleTerrainAndTanks = (worldScale: number) => {
        if (!this.leftTank || !this.rightTank || !this.ground) return;
        this.ground.resize(this.innerWidth, this.innerHeight);
        const leftTankX = floor(this.innerWidth / 4);
        const rightTankX = floor((this.innerWidth * 3) / 4);
        for (const [tank, x] of [
            [this.leftTank, leftTankX],
            [this.rightTank, rightTankX],
        ] as const) {
            tank.innerWidth = this.innerWidth;
            tank.innerHeight = this.innerHeight;
            tank.setScale(worldScale);
            tank.x = x;
            tank.y = this.innerHeight - this.ground.heights[x];
            tank.dx = 0;
            tank.dy = 0;
        }
    };

    // Снаряд в полёте переносится в новые координаты пропорционально: сброс терял бы
    // уже израсходованное оружие и подвешивал ход на игроке (ревью PR #41). Радиус
    // снаряда и взрыва тоже масштабируются новым коэффициентом (issue #455) — тем же,
    // что получают танки, — иначе после ресайза корпус стал бы больше, а снаряд и
    // кратер остались бы прежнего размера. Эффект косметический (на реплей не влияет:
    // там размер зафиксирован записью, ресайза нет).
    private rescaleBullet = (prevWidth: number, prevHeight: number, worldScale: number) => {
        if (!this.bullet) return;
        this.bullet.x = floor((this.bullet.x * this.innerWidth) / prevWidth);
        this.bullet.y = floor((this.bullet.y * this.innerHeight) / prevHeight);
        this.bullet.lastX = this.bullet.x;
        this.bullet.lastY = this.bullet.y;
        this.bullet.innerWidth = this.innerWidth;
        this.bullet.innerHeight = this.innerHeight;
        this.bullet.setScale(worldScale);
    };

    initPaint = () => {
        const canvas = this.canvasRef.current;
        if (canvas) {
            this.ctx = canvas.getContext('2d');
        }
        this.fit();
        if (this.rules && this.seed !== undefined) {
            this.initBattle(this.seed, this.rules);
            this.animate();
            this.fullRedraw();
            this.observeResize();
            return;
        }
        // Размер и инсеты safe-зоны, на которых реально пойдёт физика этого боя, —
        // их пишет реплей. Инсеты берём те, что активны сейчас (их успел донести
        // `setArenaInsets` до асинхронного initPaint) — рельеф генерится под них,
        // и ровно они записываются: реплей воспроизведёт тот же рельеф.
        this.classicField = {
            width: this.innerWidth,
            height: this.innerHeight,
            insets: {
                top: Math.round(this.arenaInsets.top),
                bottom: Math.round(this.arenaInsets.bottom),
            },
        };
        this.callbacks.onFieldInit?.(this.classicField);
        const { sand } = GamePlay.images;
        const { leftTankWeapons, rightTankWeapons } = this.allWeapons;
        this.ground = new Ground(
            this.innerWidth,
            this.innerHeight,
            this.random,
            sand,
            this.arenaInsets,
            // Тонировка земли и подсветка кромки — из модели света боя (#545). Без
            // сида (тесты/реплей) — пусто: рельеф как до светила. Плюс тонировка от
            // осадков при reduced-motion (#546): там частиц нет, погоду несёт цвет
            // рельефа (мокрый песок темнее, наледь светлее, пыль бури — теплее).
            [
                ...(this.sceneLight?.groundTint ?? []),
                ...precipGroundTint(this.precipPreset, this.reducedMotion),
            ],
            this.sceneLight?.edgeColor,
            // Дождь темнит воронки и смягчает их край (#547). Стиль передаём, только
            // если у пресета есть затемнение — иначе Ground рисует воронки как обычно.
            this.weatherModifier.craterDarkenAlpha > 0
                ? {
                      darkenAlpha: this.weatherModifier.craterDarkenAlpha,
                      edgeSoftenPx: this.weatherModifier.craterEdgeSoftenPx,
                  }
                : undefined,
        );
        // Базовый ветер боя с поправкой пресета (снег +1/3, #547). Домножение поверх
        // одного `generateWind` — RNG-поток боя не сдвигается, реплей воспроизводится
        // побитово.
        this.wind = applyWindModifier(generateWind(this.random), this.weatherModifier);
        this.callbacks.onWindInit?.(this.wind);
        // Новый ветер бури (#547) — из сида, чтобы смена в реплее была той же. Считаем
        // здесь, когда известен базовый ветер (направление смены — противоположно ему).
        this.stormWind =
            this.weatherModifier.windShiftsMidBattle && this.seed !== undefined
                ? stormShiftedWind(this.seed, this.wind)
                : undefined;
        // Масштаб мира от ширины арены (issue #455): танки/ствол/снаряд/взрыв
        // считаются в мировых единицах и рисуются через этот коэффициент. В режиме
        // реплея innerWidth зафиксирован записью → scale тот же, что при записи.
        const worldScale = computeWorldScale(this.innerWidth);
        const leftTankX = floor(this.innerWidth / 4);
        const leftTankY = this.innerHeight - this.ground.heights[leftTankX];
        // Геометрия катков (позиции/радиус) — из реестра скинов по id, картинка
        // катка — из уже загруженного `skinImages.wheel` (issue #496). Скин
        // косметика: сама геометрия катков на боевые поля Tank не влияет
        // (см. tank-skin-parity.test.ts).
        const leftWheels = getTankSkinById(this.leftSkinId).geometry.wheels;
        const rightWheels = getTankSkinById(this.rightSkinId).geometry.wheels;
        this.leftTank = new Tank(
            leftTankX,
            leftTankY,
            this.innerWidth,
            this.innerHeight,
            0,
            leftTankWeapons,
            this.leftSkinImages?.hull,
            this.leftSkinImages?.barrel,
            worldScale,
            this.leftSkinImages?.wheel,
            leftWheels,
            !this.reducedMotion,
        );
        this.leftTank.isActive = true;
        // Флажок ветра (#550) — только на своём танке (leftTank), сразу с боевым
        // ветром: он уже посчитан выше (applyWindModifier(generateWind(...))).
        this.leftTank.setWindFlag(this.wind);
        // Игрок всегда ходит первым (см. §GDD) — HUD узнаёт об этом здесь же,
        // не дожидаясь первой передачи хода через changeActiveTank.
        this.callbacks.onTurnChange?.('player');
        this.events.turn('player', this.wind);

        const rightTankX = floor((this.innerWidth * 3) / 4);
        const rightTankY = this.innerHeight - this.ground.heights[rightTankX];
        // Правый танк рисуется тем же НЕ-зеркальным корпусом, что и левый:
        // прежний `right-tank.svg` разворачивался `scale(-1,1)` навстречу игроку,
        // но текущие геометрии (classic/heavy) симметричны, так что «повёрнутость
        // навстречу» не читалась. Зеркалирование убрано СОЗНАТЕЛЬНО (issue #481).
        // Появится асимметричный силуэт — правый корпус/ствол придётся снова
        // отражать здесь по вертикальной оси, иначе он молча поедет «не туда».
        this.rightTank = new Tank(
            rightTankX,
            rightTankY,
            this.innerWidth,
            this.innerHeight,
            Math.PI,
            rightTankWeapons,
            this.rightSkinImages?.hull,
            this.rightSkinImages?.barrel,
            worldScale,
            this.rightSkinImages?.wheel,
            rightWheels,
            !this.reducedMotion,
        );
        // Тень от светила (#545): оба танка получают направление света из модели боя.
        // Без сида (тесты/реплей) sceneLight пуст — тени нет, поведение прежнее.
        if (this.sceneLight) {
            const shadow = { direction: this.sceneLight.direction, color: TANK_SHADOW_COLOR };
            this.leftTank.shadow = shadow;
            this.rightTank.shadow = shadow;
        }
        if (this.ctx && !this.scene) {
            this.ground.draw(this.ctx);
        }
        this.animate();
        this.fullRedraw();
        this.observeResize();
    };

    /**
     * Живы ли частицы взрыва — ровно один булев факт наружу (ревью #585).
     *
     * Пул остаётся приватным: read-only контракт debug-хука (`game-debug.ts`) и
     * эталонных кадров сцены держится тем, что мутирующих методов пула (спавн,
     * сброс) снаружи попросту не видно, а не добросовестностью вызывающего —
     * `readonly` на поле защищал бы только ссылку.
     */
    get hasAliveParticles(): boolean {
        return this.particles.hasAlive();
    }

    getActiveAndTargetTanks = (t1: Tank, t2: Tank) => (t1.isActive ? [t1, t2] : [t2, t1]);

    changeActiveTank = () => {
        if (this.leftTank && this.rightTank) {
            [this.leftTank.isActive, this.rightTank.isActive] = this.leftTank.isActive
                ? [false, true]
                : [true, false];
            this.callbacks.onTurnChange?.(this.leftTank.isActive ? 'player' : 'enemy');
            this.events.turn(this.leftTank.isActive ? 'player' : 'enemy', this.wind);
            this.fullRedraw();
        }
    };

    private checkGameOver = () => {
        if (!this.leftTank || !this.rightTank) return;
        this.callbacks.onGameOverCheck({
            leftWeapons: this.leftTank.weapons.length,
            rightWeapons: this.rightTank.weapons.length,
        });
    };

    animate = () => {
        // Бой заморожен по концу боя (HP-добивание) — цикл не крутим и не
        // планируем следующий кадр: сцена застыла на кадре добивания под модалкой.
        if (this.isOver || this.isPaused || this.destroyed) return;
        this.rafTimerId = requestAnimationFrame(this.animate);
        const now = performance.now() - this.pausedMs;
        // Реальный dt между кадрами rAF — для затухания shake и slow-mo независимо
        // от throttle (иначе замедление/тряска «зависли» бы вместе с симуляцией).
        const frameDt = this.lastFrameTs ? now - this.lastFrameTs : 0;
        this.lastFrameTs = now;
        if (this.simulation) {
            this.animateBattle(this.simulation, frameDt);
            return;
        }
        // Ровно раз за тик: если кратер ещё осыпался в прошлом кадре, помечает
        // offscreen-слой террейна снова грязным (см. Ground.beginFrame).
        this.ground?.beginFrame();
        this.checkGameOver();

        // Slow-mo растягивает интервал шага: масштаб < 1 → шаги реже → взрыв,
        // частицы и осыпание земли идут в замедлении.
        const timeScale = this.slowMo.update(frameDt);
        const minInterval = BASE_FRAME_INTERVAL_MS / timeScale;
        const particlesAlive = this.particles.hasAlive();
        const shakeActive = this.camera.isActive();
        const trailActive = this.trail.hasActive();
        const windMoved = this.scene?.wind.advance(now, this.wind);
        if (
            now - this.prevTimestamp < minInterval ||
            !this.ctx ||
            !this.leftTank ||
            !this.rightTank ||
            !this.ground ||
            // Пока частицы летят, сцена дрожит, дотлевает след снаряда ИЛИ бежит
            // пунктир дуги предпросмотра (жест-рогатка, не reduced-motion) — крутим
            // цикл даже в idle, чтобы кадр перерисовывал анимированную дугу.
            (this.isIdleMode() &&
                !particlesAlive &&
                !shakeActive &&
                !trailActive &&
                !(this.showAimPreview && !this.reducedMotion))
        ) {
            // Тряска только что закончилась в тихом кадре — вернём сцену на место.
            if (this.wasShaking && !shakeActive && this.ctx) {
                this.fullRedraw();
                this.wasShaking = false;
            } else if (windMoved || this.scene?.shots.active(now)) {
                this.presentScene(now);
            }
            return;
        }

        const stepDt = now - this.prevTimestamp;
        this.prevTimestamp = now;
        // Дрожание — по реальному времени шага, чтобы длительность не зависела
        // от FPS/slow-mo (смещение пересчитывается и применяется в fullRedraw).
        this.inStep = true;
        this.camera.update(stepDt);
        this.wasShaking = this.camera.isActive();
        if (particlesAlive || shakeActive) {
            // Частицы разлетаются далеко за полосу точечной перерисовки взрыва, а
            // тряска сдвигает всю сцену — в обоих случаях перерисовываем целиком.
            if (particlesAlive) this.particles.update();
            this.fullRedraw();
        } else if (
            (this.isFireMode && (!this.bullet || this.bullet.detonated)) ||
            this.ground.isFalling
        ) {
            if (!this.bullet) {
                this.fullRedraw();
            } else if (this.bullet.detonated) {
                this.explosionAreaRedraw(this.bullet);
                this.lastRedraw = 'explosion-area';
                this.tankAreaRedraw([this.leftTank, this.rightTank]);
            } else {
                // Земля ещё осыпается от ПРОШЛОЙ воронки (осадка идёт по пикселю за
                // кадр и тянется сотнями кадров, а `fire()` её не ждёт), но снаряд уже
                // летит и не взрывался. Полоса взрыва к нему не относится: она считается
                // по ПИКОВОМУ радиусу спеки (у фугаса при scale 1.5 это ±110 px) и
                // чистилась бы каждый кадр вокруг не детонировавшего снаряда — лишняя
                // работа и смысловой сдвиг (ревью #601). Свой прошлый прямоугольник
                // снаряд стирает сам (`Bullet.draw`).
                //
                // Но саму осадку показать обязаны: `renderLayer` двигает высоты в
                // offscreen-слое независимо от запрошенного диапазона, а на сцену
                // попадает только то, что кто-то заблитил. Без полосы осыпающихся
                // столбцов воронка визуально замирала бы на весь полёт следующего
                // снаряда и прыгала на первом `fullRedraw` (ревью #601).
                this.groundFallRedraw();
                this.lastRedraw = 'ground-fall';
                this.tankAreaRedraw([this.leftTank, this.rightTank]);
            }
        } else if (!this.bullet) {
            this.lastRedraw = 'tanks';
            this.tankAreaRedraw([this.leftTank, this.rightTank]);
        }

        if (this.isAngleMode || (this.isMoveMode && !this.leftTank.dx)) this.activateMode('idle');
        if (
            this.isFireMode &&
            !this.bullet &&
            !this.ground.isFalling &&
            !this.leftTank.dy &&
            !this.rightTank.dy
        ) {
            if (this.rightTank.isActive) {
                this.rightTank.isActive = false;
                this.botAiming();
                if (this.rightTank.isReadyToFire) {
                    this.tankAreaRedraw([this.leftTank, this.rightTank]);
                    this.botFire();
                }
            } else {
                this.activateMode('idle');
            }
        }

        this.moveBullet(this.ctx);

        // Частицы и след — поверх всего (сцена, взрыв, снаряд уже нарисованы этим кадром).
        // Каждая точка следа сама очищает свой прошлый прямоугольник (bullet-trail.ts),
        // поэтому trail.draw безопасен и без fullRedraw этого кадра.
        if (particlesAlive && !this.scene) {
            this.particles.draw(this.ctx);
        }
        if (trailActive) {
            // Цвет следа — тип текущего снаряда; после его убирания хвост догорает
            // в том же цвете (`trailColor` держится за бой).
            this.trail.draw(this.ctx, this.bullet?.spec.trail.color ?? this.trailColor);
        }

        // fullRedraw мог оставить сдвиг тряски в трансформе — сбрасываем в базу,
        // чтобы следующий кадр с точечной перерисовкой не чистил смещённую область.
        if (this.camera.offsetX || this.camera.offsetY) {
            const dpr = getDevicePixelRatio();
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        this.inStep = false;
        this.presentScene(now);
    };

    /** Записываем прежние правила с точными слотами. Существующий декодер v2–v5 не меняется. */
    get classicReplay(): TReplayV6 | null {
        const { seed, classicField } = this;
        if (seed === undefined || !classicField || !this.events.shots || this.simulation)
            return null;
        const { width, height, insets } = classicField;
        if (
            width < MIN_BATTLE_SIZE ||
            width > MAX_BATTLE_SIZE ||
            height < MIN_BATTLE_SIZE ||
            height > MAX_BATTLE_SIZE ||
            insets.top + insets.bottom >= height
        )
            return null;
        const data = {
            ...classicField,
            version: 6 as const,
            rulesVersion: 1 as const,
            botLevel: 1 as const,
            moves: this.events.moves,
            arsenal: {
                player: this.allWeapons.leftTankWeapons.map((weapon) => weapon.kind),
                enemy: this.allWeapons.rightTankWeapons.map((weapon) => weapon.kind),
            },
        };
        return typeof seed === 'string' && DAILY_SEED_PATTERN.test(seed)
            ? { ...data, seed, mode: 'daily' }
            : { ...data, seed, mode: 'standard' };
    }

    private playEffect(effect: 'hit' | 'miss' | 'fire') {
        // В новом виде выстрел и удар уже озвучены адаптером событий.
        if (!this.wow && !this.isPaused && this.callbacks.effectsEnabled?.() !== false)
            void this.audio.playSfx(effect);
    }

    /** Для v2 размер и отступы фиксируются один раз. Resize меняет только масштаб показа. */
    private initBattle(seed: number | string, rules: TBattleRules) {
        const width = Math.max(
            MIN_BATTLE_SIZE,
            Math.min(MAX_BATTLE_SIZE, Math.trunc(this.innerWidth)),
        );
        const height = Math.max(
            MIN_BATTLE_SIZE,
            Math.min(MAX_BATTLE_SIZE, Math.trunc(this.innerHeight)),
        );
        const top = Math.min(height - 1, Math.max(0, Math.round(this.arenaInsets.top)));
        const bottom = Math.min(height - top - 1, Math.max(0, Math.round(this.arenaInsets.bottom)));
        this.fixedLogicalSize = { width, height };
        this.arenaInsets = { top, bottom };
        this.fit();
        const mode =
            typeof seed === 'string' && DAILY_SEED_PATTERN.test(seed) ? 'daily' : 'standard';
        this.restoring = !!this.restore?.length;
        const battle = new BattleSimulation(
            {
                seed,
                width,
                height,
                insets: this.arenaInsets,
                world: this.world,
                ...(this.versus ?? { mode }),
                botLevel: rules.botLevel,
                controllers: this.playback ? ['replay', 'replay'] : this.controllers,
            },
            this.events,
            rules,
        );
        if (this.restore?.length) {
            if (!catchUp(battle, this.restore) || !battle.ready)
                throw new Error('Несовместимый журнал комнаты');
            this.restoring = false;
        }
        this.simulation = battle;
        if (this.isPaused) battle.setPaused(true);
        this.ground = battle.ground;
        this.leftTank = battle.player;
        this.rightTank = battle.enemy;
        if (this.versus?.mode !== 'duel') this.rightTank.gunpointAngle = Math.PI + 0.19;
        if (this.restore?.length) this.events.turn(battle.side, battle.wind, battle.pilot);
        this.callbacks.onFieldInit?.({ width, height, insets: this.arenaInsets });
        this.ground.attachAppearance(
            GamePlay.images.sand,
            [
                ...(this.sceneLight?.groundTint ?? []),
                ...precipGroundTint(this.precipPreset, this.reducedMotion),
            ],
            this.sceneLight?.edgeColor,
            this.weatherModifier.craterDarkenAlpha > 0
                ? {
                      darkenAlpha: this.weatherModifier.craterDarkenAlpha,
                      edgeSoftenPx: this.weatherModifier.craterEdgeSoftenPx,
                  }
                : undefined,
        );
        for (const [tank, skin, images] of [
            [battle.player, this.leftSkinId, this.leftSkinImages],
            [battle.enemy, this.rightSkinId, this.rightSkinImages],
        ] as const) {
            tank.attachSkin(
                images?.hull,
                images?.barrel,
                images?.wheel,
                getTankSkinById(skin).geometry.wheels,
                !this.reducedMotion,
            );
            if (this.sceneLight)
                tank.shadow = { direction: this.sceneLight.direction, color: TANK_SHADOW_COLOR };
        }
        this.wind = battle.wind;
        this.leftTank.setWindFlag(this.wind);
        this.callbacks.onWindInit?.(this.wind);
        this.activateMode('idle');
    }

    /** Реакции сцены на события расчёта. Никаких записей в состояние модели. */
    private presentBattleEvent(event: TBattleEvent) {
        const battle = this.simulation;
        if (!battle) return;
        if (event.type === 'move') this.activateMode('move');
        if (event.type === 'aim' && battle.driver === 'bot') this.botKind = event.weapon;
        if (event.type === 'turn') {
            this.botKind = undefined;
            this.announceSettlement();
            if (this.wind !== event.wind) {
                this.wind = event.wind;
                battle.player.setWindFlag(event.wind);
                this.callbacks.onWindChange?.(event.wind);
            }
            if (event.pilot !== undefined) {
                this.scene?.setPilot(event.pilot);
                this.selectCharge(battle.loadout?.selected?.kind ?? EWeaponKind.HighExplosive);
            }
            this.activateMode(battle.driver === 'bot' ? 'fire' : 'idle');
        }
        if (event.type === 'shot' && battle.bullet) {
            this.lastShooterIsLeft = event.side === 'player';
            this.shotTrail =
                event.pilot !== undefined
                    ? event.pilot === 0
                        ? this.ownGhostTrail
                        : this.enemyGhostTrail
                    : this.lastShooterIsLeft
                      ? this.ownGhostTrail
                      : (this.botTrail ?? this.enemyGhostTrail);
            this.shotTrail.beginRecording();
            this.bullet = battle.bullet;
            this.trailColor = battle.bullet.spec.trail.color;
            this.activateMode('fire');
            if (this.scene) {
                this.scene.sight.invalidate();
                const shooter = this.lastShooterIsLeft ? battle.player : battle.enemy;
                // Расчёт уже дал время полёта. Не запускаем пристрелку ещё раз ради кадра.
                const ticks = event.flightMs / BATTLE_STEP_MS;
                if (this.lastShooterIsLeft || this.versus?.mode === 'duel')
                    this.scene.strip?.start(
                        shooter,
                        this.lastFrameTs,
                        ticks,
                        this.lastShooterIsLeft,
                    );
                this.scene.shots.fire(shooter, battle.bullet, this.lastFrameTs, ticks);
            }
            this.playEffect('fire');
        }
        if (event.type === 'explosion' && battle.bullet) {
            this.scene?.shots.impact(battle.bullet, this.lastFrameTs);
            if (event.focus === 0) this.resolveDetonation();
            else this.emitFocusBurst();
        }
    }

    private animateBattle(battle: BattleSimulation, dt: number) {
        const ctx = this.ctx;
        if (!ctx) return;
        const windMoved = this.scene?.wind.advance(this.lastFrameTs, this.wind);
        const idle =
            battle.ready &&
            !this.camera.isActive() &&
            !this.particles.hasAlive() &&
            !this.trail.hasActive();
        this.elapsed = idle ? 0 : this.elapsed + Math.min(dt, 120) * this.slowMo.update(dt);
        while (this.elapsed >= BATTLE_STEP_MS && battle.stage !== 'over') {
            this.elapsed -= BATTLE_STEP_MS;
            const prev = battle.stage;
            this.camera.update(BATTLE_STEP_MS);
            this.particles.update();
            battle.step();
            if (this.elapsed >= BATTLE_STEP_MS && battle.ground.isFalling)
                this.scene?.terrain.includeFall(battle.ground);
            if (prev === 'moving' && battle.ready) {
                this.activateMode('idle');
                this.callbacks.onMoveEnd?.();
            }
            if (this.bullet && !battle.bullet) {
                this.shotTrail.commit();
                if (this.lastShooterIsLeft && !this.versus) this.enemyGhostTrail.clear();
            }
            this.bullet = battle.bullet;
            if (this.bullet && !this.bullet.detonated) {
                const { x, y, spec } = this.bullet;
                this.shotTrail.record(x, y);
                if (this.scene) this.scene.shots.track(x, y);
                else this.trail.emit(x, y, spec.trail.life, spec.trail.size);
            }
        }
        // В простое перерисовываем только изменившийся кадр. Подсветка и
        // облака обновляются в ритме WindLayer, уменьшенное движение замирает.
        if (idle && !this.isAngleMode && !this.wasShaking && !this.sceneDirty) {
            if (
                this.scene
                    ? !windMoved && !this.scene.shots.active(this.lastFrameTs)
                    : !this.showAimPreview
            )
                return;
        }
        this.sceneDirty = false;
        this.wasShaking = this.camera.isActive();
        this.fullRedraw();
        if (!this.scene) {
            if (this.bullet?.detonated) this.bullet.paintExplosion(ctx);
            else this.bullet?.draw(ctx, true);
            this.particles.draw(ctx);
            this.trail.draw(ctx, this.trailColor);
        }
        if (this.isAngleMode) this.activateMode('idle');
        if (battle.stage === 'over') {
            this.stop();
            const finish = () => {
                const event = this.ending;
                this.ending = undefined;
                if (event) this.callbacks.onBattleEvent?.(event);
            };
            // Расчёт уже остановлен: дальше идёт только показ сцены.
            const draw = (at: number) => this.presentScene(at);
            if (!this.scene?.finish.extend(this, this.lastFrameTs, draw, finish)) finish();
        }
    }

    screenX(x: number) {
        return this.scene?.view.projectX(x) ?? x;
    }

    screenY(y: number) {
        return this.scene?.view.projectY(y) ?? y;
    }

    private presentScene(now: number) {
        const { ctx, scene, ground, leftTank, rightTank } = this;
        if (!scene || !ctx || !ground || !leftTank || !rightTank) return;
        const dpr = getDevicePixelRatio();
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, this.camera.offsetX * dpr, this.camera.offsetY * dpr);
        if (this.simulation)
            scene.view.fit(
                this.innerWidth,
                this.innerHeight,
                this.arenaZone,
                leftTank,
                rightTank,
                this.bullet,
                now,
            );
        scene.landscape(
            ctx,
            this.innerWidth,
            this.innerHeight,
            ground,
            this.arenaZone,
            this.bullet,
            now,
            this.camera.offsetX,
            this.camera.offsetY,
            this.showAimPreview,
        );
        this.drawGhostTrails(ctx);
        scene.shots.behindTanks(ctx, now, scene.wind, this.innerHeight, ground.heights);
        // Начало направляющей скрывается внутри ствола, не перекрывая лицо.
        const active = this.simulation?.activeTank ?? leftTank;
        if (
            this.simulation?.ready &&
            active.weapons.length &&
            this.simulation.driver !== 'remote'
        ) {
            const target = this.simulation.targetTank;
            if (this.simulation.pilot !== undefined)
                scene.marker(ctx, active, this.simulation.pilot);
            scene.sight.drawCorrection(ctx, scene.view, active, target, this.simulation.pilot);
            scene.sight.draw(
                ctx,
                active,
                target,
                ground,
                this.wind,
                this.selectedKind,
                this.simulation.rules.botLevel,
                this.callbacks.onRisk,
                this.simulation.assisted,
            );
            if (this.showAimPreview || this.showBarrelReadout) this.drawBarrelReadoutOnly(ctx);
        } else if (!this.simulation) {
            if (this.showAimPreview) this.drawAimPreview(ctx);
            else if (this.showBarrelReadout) this.drawBarrelReadoutOnly(ctx);
        }
        const fired = this.bullet?.spec.kind;
        scene.tank(
            ctx,
            leftTank,
            false,
            now,
            ground.heights,
            (this.lastShooterIsLeft && fired) ||
                (this.versus && !leftTank.isActive ? undefined : this.selectedKind),
        );
        scene.tank(
            ctx,
            rightTank,
            true,
            now,
            ground.heights,
            (!this.lastShooterIsLeft && fired) ||
                (this.versus?.mode === 'duel' && rightTank.isActive
                    ? this.selectedKind
                    : this.botKind),
        );
        scene.shots.draw(ctx, now, this.particles.particlesView, scene.wind);
        if (scene.strip && (this.lastShooterIsLeft || this.versus?.mode === 'duel')) {
            const previous = scene.strip.best;
            scene.strip.capture(ctx.canvas, now, this.bullet);
            if (scene.strip.best && scene.strip.best !== previous)
                this.callbacks.onBestShot?.(scene.strip.best);
        }
        ctx.restore();
    }

    private tankAreaRedraw(tanks: Tank[]) {
        // Линия прицела и подпись у ствола могут выходить далеко за паддинг вокруг
        // танка — точечная перерисовка их не очистит, поэтому при активном
        // предпросмотре (жест) ИЛИ подписи у ствола (hover мышью, #565) берём fullRedraw.
        if (this.scene || this.showAimPreview || this.showBarrelReadout) {
            this.fullRedraw();
            return;
        }
        this.redrawGroundUnderTanks(tanks);
        tanks.forEach((tank) => {
            if (this.ctx && this.ground) {
                tank.draw(this.ctx, this.mousePos, this.ground);
            }
        });
    }

    /**
     * Точечная перерисовка полосы под взрывом. Границы — ОДНА пара координат на всё
     * (`bullet.explosionRedrawRange`, issue #582); чем это лечится и почему полоса
     * статична — в шапке `explosion-area.ts`, здесь не пересказываем.
     */
    private explosionAreaRedraw(bullet: Bullet) {
        const { from, to } = bullet.explosionRedrawRange;
        this.groundBandRedraw(from, to);
    }

    /**
     * Перерисовывает полосу рельефа, которая осыпается прямо сейчас
     * (`Ground.fallingFrom/To`, ревью #601). Диапазон берётся у земли — его метит
     * тот же проход `renderLayer`, который двигает высоты, — а не считается второй
     * формулой по координатам прошлой воронки.
     *
     * Зовётся ДО перерисовки танков, поэтому читает диапазон ПРОШЛОГО кадра: чистить
     * полосу после того, как танки уже нарисованы, значило бы стереть их. Это верно
     * потому, что набор осыпающихся столбцов только сужается (столбец уходит из него
     * навсегда, когда досыпался) — прошлый диапазон надмножество текущего, и это
     * свойство держит тест в `ground.test.ts`.
     *
     * Полоса на пиксель шире с каждой стороны: контур рельефа обводится линией
     * шириной 2 (`lineWidth = 2` в `renderLayer`), то есть крайний столбец красит
     * и половину соседнего.
     */
    private groundFallRedraw() {
        if (!this.ground) return;
        const { fallingFrom, fallingTo } = this.ground;
        if (fallingFrom < 0 || fallingTo < fallingFrom) return;
        this.groundBandRedraw(fallingFrom - GROUND_STROKE_MARGIN, fallingTo + GROUND_STROKE_MARGIN);
    }

    /**
     * Общий примитив точечной перерисовки: стереть вертикальную полосу, положить в
     * неё рельеф и починить призрачную трассу. Одно место на все точечные ветки
     * кадра — расхождение очистки и блита рельефа (симптом #582) невозможно
     * структурно, а не «поправлено на 5 пикселей».
     */
    private groundBandRedraw(from: number, to: number) {
        // Сменная сцена соберёт кадр целиком после обновления обоих танков.
        if (this.scene) return;
        if (this.ctx && this.ground) {
            this.ctx.clearRect(from, 0, to - from, this.innerHeight);
            this.ground.draw(this.ctx, from, to);
            // Точечная перерисовка чистит лишь узкую вертикальную полосу — призрачная
            // трасса (issue #543), если проходит через неё, обязана быть перерисована
            // здесь же (клип по этой полосе), иначе останется дыра до следующего
            // fullRedraw. Клип же не даёт «пересветить» альфу нетронутых сегментов
            // трассы вне этой полосы (compositing без клипа удваивал бы альфу на
            // каждый кадр роста взрыва).
            this.clippedGhostTrailRedraw(this.ctx, from, 0, to - from, this.innerHeight);
        }
    }

    fullRedraw() {
        if (!this.ctx || !this.leftTank || !this.rightTank || !this.ground) return;
        if (this.scene) {
            if (!this.simulation) {
                this.ground.syncHeights();
                this.leftTank.draw(this.ctx, this.mousePos, this.ground, false);
                this.rightTank.draw(this.ctx, this.mousePos, this.ground, false);
            }
            this.lastRedraw = 'full';
            if (!this.inStep) this.presentScene(this.lastFrameTs);
            return;
        }
        // Screen shake: сдвигаем всю сцену на смещение камеры (0 вне тряски).
        // Трансформ включает dpr, сдвиг задаём в CSS-пикселях (× dpr).
        const ox = this.camera.offsetX;
        const oy = this.camera.offsetY;
        const dpr = getDevicePixelRatio();
        this.ctx.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
        // Чистим с запасом на сдвиг, иначе на краю остаётся полоса прошлого кадра.
        const padX = SHAKE_CLEAR_PAD + Math.abs(ox);
        const padY = SHAKE_CLEAR_PAD + Math.abs(oy);
        this.ctx.clearRect(-padX, -padY, this.innerWidth + padX * 2, this.innerHeight + padY * 2);
        this.ground.draw(this.ctx);
        this.drawGhostTrails(this.ctx);
        this.leftTank.draw(this.ctx, this.mousePos, this.ground);
        this.rightTank.draw(this.ctx, this.mousePos, this.ground);
        // Дуга+подпись при жесте (тач) ИЛИ одна подпись при hover мышью (issue #565) —
        // взаимно исключаются, оба сразу не включаются.
        if (this.showAimPreview) this.drawAimPreview(this.ctx);
        else if (this.showBarrelReadout) this.drawBarrelReadoutOnly(this.ctx);
        // Метку ставит сам полный перерисов — тогда она верна и когда в него
        // эскалировала точечная ветка (см. `lastRedraw`), и когда его дёрнули
        // вне кадрового цикла (resize, смена хода).
        this.lastRedraw = 'full';
    }

    /**
     * Рисует обе призрачные трассы (issue #543) — над рельефом, под танками:
     * декорация арены, не должна перекрывать корпуса. `draw` внутри сам
     * не рисует ничего, если трасса не активна (`!isActive` — ранний выход).
     */
    private drawGhostTrails(ctx: CanvasRenderingContext2D) {
        const scale = this.leftTank?.scale ?? 1;
        const dashUnit = ghostDashUnit(scale);
        if (this.versus) {
            const pilot = this.simulation?.pilot;
            if (pilot !== undefined)
                (pilot === 0 ? this.ownGhostTrail : this.enemyGhostTrail).draw(
                    ctx,
                    PILOTS[pilot].color,
                    dashUnit,
                );
            else this.botTrail?.draw(ctx, ENGINE_COLORS.enemy, dashUnit);
            return;
        }
        this.ownGhostTrail.draw(ctx, ENGINE_COLORS.accent, dashUnit);
        this.enemyGhostTrail.draw(ctx, ENGINE_COLORS.enemy, dashUnit);
    }

    /**
     * Патч-ап призрачных трасс поверх точечной перерисовки (issue #543): клип по
     * ровно тому прямоугольнику, что был очищен вызывающим, — трасса
     * перерисовывается там, где реально стёрта, и не задевает остальной канвас
     * (без клипа повторный `stroke` по тому же контуру каждый кадр удваивал бы
     * альфу — трасса темнела бы, а не оставалась ~35%).
     */
    private clippedGhostTrailRedraw(
        ctx: CanvasRenderingContext2D,
        x: number,
        y: number,
        width: number,
        height: number,
    ) {
        if (!this.ownGhostTrail.isActive && !this.enemyGhostTrail.isActive) return;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, width, height);
        ctx.clip();
        this.drawGhostTrails(ctx);
        ctx.restore();
    }

    /**
     * Стирает и перерисовывает узкую вертикальную полосу вокруг каждого танка.
     * Ширина полосы — НЕ константа (#580): `tankRedrawPaddingX` берёт максимум из
     * запаса на декор корпуса (ствол, мачта флажка) и фактического вылета тени,
     * посчитанного той же геометрией, которой тень рисуется (`tank-shadow.ts`).
     * Пока зона была литералом `50`, увеличение тени в #571 оставляло за танком
     * след и копило альфу под ним кадр за кадром во время осыпания земли: тень
     * рисовалась заново поверх неочищенной предыдущей.
     */
    private redrawGroundUnderTanks(tanks: Tank[]) {
        tanks.forEach((tank) => {
            if (this.ctx && this.ground) {
                // Готовое число у танка, а не расчёт в кадре: `tankRedrawPaddingX`
                // прогоняет геометрию тени по двум направлениям света, а эта ветка
                // бежит и в idle (ревью #601). Танк держит его закешированным по
                // ширине корпуса — то есть пересчитывает только на ресайзе.
                const padding = tank.redrawPaddingX;
                const x = tank.x - padding;
                const width = tank.tankWidth + padding * 2;
                this.ctx.clearRect(x, 0, width, this.innerHeight);
                this.ground.draw(this.ctx, x, x + width);
                this.clippedGhostTrailRedraw(this.ctx, x, 0, width, this.innerHeight);
            }
        });
    }

    // Реплика бота по исходу выстрела: кто задет (никто/сам стрелявший/
    // противник) определяет категорию, this.random выбирает конкретный текст —
    // детерминировано на seed боя, как и остальная физика. На своём промахе
    // или самостреле бот молчит (resolveBotReplyCategory → null).
    private emitBotReply(result?: TShotResult) {
        if (this.versus?.mode === 'duel') return;
        if (!this.bullet || !this.leftTank || !this.rightTank) return;
        const shooterIsBot = !this.lastShooterIsLeft;
        const firedTank = this.lastShooterIsLeft ? this.leftTank : this.rightTank;
        const hit = result
            ? result.dealt
                ? 'opponent'
                : result.self
                  ? 'self'
                  : 'none'
            : !this.bullet.isTankHit
              ? 'none'
              : this.bullet.hittedTank === firedTank
                ? 'self'
                : 'opponent';
        const category = resolveBotReplyCategory({ shooterIsBot, hit });
        // Свой промах/самострел бот не комментирует — resolve вернёт null.
        if (!category) return;
        const locale = this.callbacks.getLocale?.() ?? 'ru';
        const base =
            this.versus?.mode === 'team' && result
                ? {
                      category,
                      text: teamGrumble(result.shot, this.simulation?.pilot, result.dealt)[locale],
                  }
                : pickBotReply(category, this.random, locale);
        // Сохраняем порядок обращений к генератору исходной записи. Оформление
        // получает уже выбранную эмоцию и номер выстрела.
        const reply =
            result && this.scene?.art
                ? {
                      category,
                      text: this.scene.art.comment(
                          category,
                          result.shot + this.scene.voiceOffset,
                          this.versus?.mode === 'team',
                          locale,
                      ),
                  }
                : base;
        this.callbacks.onBotReply(reply);
        if (this.wow)
            this.callbacks.onBattleEvent?.({
                type: 'reply',
                mood: reply.category,
                text: reply.text,
            });
    }

    moveBullet = (ctx: CanvasRenderingContext2D) => {
        if (!this.isFireMode || !this.bullet) return;
        this.bullet.move();
        // Снаряд ещё летит (не детонировал) — след кладём только вдоль полёта, не
        // поверх растущего взрыва. Гейт по `detonated`, а не `explosionRadius === 0`:
        // у кластера радиус сбрасывается в ноль на каждой смене очага (ловушка #483).
        if (!this.bullet.detonated) {
            if (!this.scene)
                this.trail.emit(
                    this.bullet.x,
                    this.bullet.y,
                    this.bullet.spec.trail.life,
                    this.bullet.spec.trail.size,
                );
            // Призрачная трасса (issue #543): те же живые точки полёта, что и у
            // затухающего следа выше — реально пройденный путь, не пересчитанная
            // дуга (детерминизм реплея не тронут).
            (this.lastShooterIsLeft ? this.ownGhostTrail : this.enemyGhostTrail).record(
                this.bullet.x,
                this.bullet.y,
            );
        }
        // Детонировавший снаряд по определению «попал» — спрашивать землю второй раз
        // незачем, и именно этот повторный вопрос подвешивал бой (ревью #601):
        // `isHit` проверяет землю через `this.radius`, а `drawExplosion` его обнуляет,
        // так что со второго кадра взрыва гейт закрывался. Пока `move()` работал после
        // детонации, снаряд «дотапливался» гравитацией и гейт снова открывался; после
        // заморозки снаряда открыть его стало нечему — вспышка застывала, воронки не
        // было, `bullet` не сбрасывался и ход не передавался. Заодно уходит лишний
        // `isPointInPath` по обоим танкам на каждом кадре взрыва.
        if (this.bullet.detonated || this.bullet.isHit(ctx)) {
            // Разовая раздача попадания (урон, звук, подскок, slow-mo) — по явному
            // флагу детонации, ОДИН раз: многоочаговый кластер иначе раздал бы урон
            // и звук трижды (ловушка #483).
            if (!this.bullet.detonated) {
                this.bullet.detonated = true;
                this.events.explosion(
                    this.bullet.explosionCenterX,
                    this.bullet.explosionCenterY,
                    this.bullet.focusIndex,
                    this.bullet.focusMaxRadius,
                );
                this.scene?.shots.impact(this.bullet, this.lastFrameTs);
                this.resolveDetonation();
            }
            this.bullet.drawExplosion(this.scene ? null : ctx);
            // Смена очага кластера: частицы и тряска нового очага + один
            // принудительный fullRedraw, иначе круг предыдущего очага останется грязью.
            if (this.bullet.consumeFocusAdvanced()) {
                this.events.explosion(
                    this.bullet.explosionCenterX,
                    this.bullet.explosionCenterY,
                    this.bullet.focusIndex,
                    this.bullet.focusMaxRadius,
                );
                this.scene?.shots.impact(this.bullet, this.lastFrameTs);
                this.emitFocusBurst();
                this.fullRedraw();
            }
        }

        if (!this.bullet.isFinished) {
            if (!this.scene) this.bullet.draw(ctx);
            return;
        }
        // Владение призрачной трассой (issue #543): своя трасса заменяется здесь на
        // только что долетевший выстрел (значит, живёт до конца следующего своего
        // выстрела — а не до этого места); трасса бота гаснет ровно в конце вашего
        // хода — то есть здесь же, когда СВОЙ выстрел долетел и ход уходит к боту.
        if (this.lastShooterIsLeft) {
            this.ownGhostTrail.commit();
            this.enemyGhostTrail.clear();
        } else {
            this.enemyGhostTrail.commit();
        }
        this.bullet = undefined;
        this.callbacks.onShotEnd?.();
        this.announceSettlement();
        // Выстрел завершён — считаем его для таймера смены ветра бури (#547) и, если
        // подошёл момент, меняем ветер. До передачи хода: следующий стрелок целится
        // уже с новым ветром, а HUD показывает смену на своём ходе.
        this.completedShots += 1;
        this.maybeShiftStormWind();
        this.changeActiveTank();
    };

    /**
     * Смена ветра бурей в середине боя (#547, §7.8): один раз, после
     * `STORM_WIND_SHIFT_AFTER_SHOTS` завершённых выстрелов, ставит выведенный из сида
     * `stormWind` и сообщает HUD (`onWindChange`) — смена обязана быть видимым
     * событием. Момент фиксирован номером выстрела, поэтому в реплее он ровно тот же.
     * Нет бури / уже сменили / рано — no-op.
     */
    private maybeShiftStormWind() {
        if (this.stormWind === undefined || this.stormWindShifted) return;
        if (this.completedShots < STORM_WIND_SHIFT_AFTER_SHOTS) return;
        // Бой уже кончился этим же выстрелом — смены не объявляем: плашка «Буря сменила
        // ветер» выехала бы поверх экрана результата, сообщая о ветре, которым уже некому
        // пользоваться. Порядок вызовов делает это возможным: счётчик выстрелов растёт в
        // конце разрешения снаряда, а `isOver` к этому моменту уже выставлен добиванием.
        if (this.isOver) return;
        this.stormWindShifted = true;
        this.wind = this.stormWind;
        this.callbacks.onWindChange?.(this.wind);
        // Флажок ветра (#550) следует за сменой — иначе после бури он бы показывал
        // старое направление, разойдясь с ячейкой «Ветер» и HUD-плашкой смены.
        if (this.leftTank) {
            this.leftTank.setWindFlag(this.wind);
        }
    }

    /**
     * Разовая раздача детонации (issue #483): попадание в танк — вспышка урона,
     * сильная тряска и slow-mo; промах — частицы/тряска первого очага земли и
     * slow-mo только у типов с `slowMoOnMiss` (мощный заряд). Тряска/частицы
     * последующих очагов кластера идут отдельно (`emitFocusBurst` на смене очага).
     */
    private resolveDetonation() {
        if (!this.bullet || !this.leftTank || !this.rightTank) return;
        const { spec } = this.bullet;
        if (this.bullet.isTankHit) {
            this.particles.emitBurst(
                damageFlashBurst(this.bullet.explosionCenterX, this.bullet.explosionCenterY),
            );
            this.camera.addTrauma(spec.shakeHit);
            this.slowMo.trigger();
        } else {
            this.emitFocusBurst();
            if (spec.slowMoOnMiss) this.slowMo.trigger();
        }
        const result = this.simulation?.lastResult;
        this.emitBotReply(result);
        if (result) {
            if (this.scene) {
                this.scene.report(result, this.lastFrameTs);
                if (this.scene.finish.active) {
                    const { player, enemy } = result.hp;
                    const mode = this.versus?.mode;
                    const winner = player === enemy ? null : player > enemy ? 'player' : 'enemy';
                    this.callbacks.onBattleEvent?.({
                        type: 'knockout',
                        outcome: deriveOutcome(player, enemy),
                        ...(mode ? { mode, winner } : {}),
                    });
                }
                this.scene.sight.remember(
                    result,
                    this.leftTank.scale,
                    this.callbacks.getLocale?.() ?? 'ru',
                    this.simulation?.pilot,
                );
            }
            this.callbacks.onResult?.({ ...result, hp: { ...result.hp } });
            this.playEffect(result.dealt || result.self ? 'hit' : 'miss');
            return;
        }
        if (this.bullet.isTankHit && this.bullet.hittedTank) {
            this.events.damage(
                this.bullet.hittedTank === this.leftTank ? 'player' : 'enemy',
                this.bullet.power,
                'direct',
                this.bullet,
            );
            this.playEffect('hit');
            this.bullet.hittedTank.jumpOnHit(
                this.bullet.power,
                this.bullet.gravity,
                this.bullet.dx,
            );
            this.callbacks.onTankHit({
                hittedIsLeft: this.bullet.hittedTank === this.leftTank,
                leftActive: !!this.leftTank?.isActive,
                power: this.bullet.power,
                x: this.bullet.explosionCenterX,
                y: this.bullet.explosionCenterY,
            });
        } else {
            this.playEffect('miss');
        }
    }

    /**
     * Комья земли и лёгкая тряска ОДНОГО очага (текущего) при взрыве по земле.
     * Роющий бьёт узким столбом (`groundColumn`), остальные — широким веером.
     * Прямое попадание в танк частиц земли не даёт (вспышка урона — в
     * `resolveDetonation`). Позиция — центр текущего очага (кластер смещает очаги).
     */
    private emitFocusBurst() {
        if (!this.bullet || this.bullet.isTankHit) return;
        const { spec } = this.bullet;
        const x = this.bullet.explosionCenterX;
        const y = this.bullet.explosionCenterY;
        const burst = spec.groundColumn
            ? groundColumnBurst(x, y, spec.groundBurstCount)
            : groundBurst(x, y, spec.groundBurstCount);
        this.particles.emitBurst(burst);
        this.scene?.shots.scatter(this.particles.particlesView, this.lastFrameTs);
        this.camera.addTrauma(spec.shakeMiss);
    }

    private slope(tank?: Tank) {
        const matrix = tank?.currentTransformer;
        return matrix?.a ? matrix.b / matrix.a : 0;
    }

    private announceSettlement() {
        if (!this.wow || !this.callbacks.onBattleEvent) return;
        const left = this.slope(this.leftTank);
        const right = this.slope(this.rightTank);
        const player = Math.abs(left) >= Math.abs(right);
        this.callbacks.onBattleEvent({
            type: 'settle',
            slope: player ? left : right,
            pan: player ? -0.5 : 0.5,
        });
    }

    botFire = () => {
        if (!this.leftTank || !this.rightTank || !this.ground) return;
        const weapon = this.rightTank.weapons[0];
        if (!weapon) return;
        this.fire(this.rightTank, this.leftTank, this.ground, weapon);
        this.rightTank.isReadyToFire = false;
    };

    botAiming = () => {
        if (!this.leftTank || !this.rightTank || !this.ground) return;
        this.mousePos = null;
        const angleStep = 0.01;
        let startAngle = (3 * Math.PI) / 2;
        const startPower = 2;
        const [step, stopCondition] =
            this.leftTank.x < this.rightTank.x
                ? [-angleStep, (curAngle: number) => curAngle > Math.PI]
                : [angleStep, (curAngle: number) => curAngle < 2 * Math.PI];

        const isOverMissing = (hitX: number, tank: Tank) => {
            const isFireMissLeft = step < 0 && hitX < tank.x;
            const isFireMissRight = step > 0 && hitX > tank.x + tank.tankWidth;
            return isFireMissLeft || isFireMissRight;
        };

        for (let curPower = startPower; curPower < 18; curPower += 1) {
            for (let currentAngle = startAngle; stopCondition(currentAngle); currentAngle += step) {
                this.rightTank.canHarmYourself = false;
                const { hitX, isTankHit } = this.virtualFire(currentAngle, curPower);

                if (isTankHit || isOverMissing(hitX, this.leftTank)) {
                    if (!isTankHit) {
                        if (
                            !this.rightTank.closestToHit ||
                            Math.abs(hitX - this.leftTank.x) < this.rightTank.closestToHit.minDiff
                        ) {
                            const count = this.rightTank.closestToHit?.count || 0;
                            this.rightTank.closestToHit = {
                                angle: currentAngle,
                                power: curPower,
                                minDiff: Math.abs(hitX - this.leftTank.x),
                                count,
                            };
                        }
                        startAngle = currentAngle - 2 * step;
                        break;
                    }
                    this.rightTank.gunpointAngle +=
                        this.random() *
                        (this.maxGameDifficulty - this.gameDifficulty) *
                        (step / 10);
                    this.rightTank.isReadyToFire = true;
                    this.rightTank.canHarmYourself = true;
                    this.rightTank.closestToHit = null;
                    return;
                }
            }
        }
        if (this.rightTank.closestToHit) {
            this.rightTank.gunpointAngle = this.rightTank.closestToHit.angle;
            this.rightTank.power = this.rightTank.closestToHit.power;
            const delta = this.rightTank.x > this.innerWidth / 2 ? -10 : 10;
            this.rightTank.x += this.rightTank.closestToHit.count > 1 ? delta : 0;
            this.rightTank.closestToHit.count += 1;
        }
        this.rightTank.isReadyToFire = true;
        this.rightTank.canHarmYourself = true;
    };

    virtualFire(angle: number, power: number): { hitX: number; isTankHit: boolean } {
        if (!this.ctx || !this.leftTank || !this.rightTank || !this.ground) {
            return { hitX: 0, isTankHit: false };
        }
        this.rightTank.gunpointAngle = angle;
        this.rightTank.power = power;
        const virtualBullet = new Bullet(
            this.innerWidth,
            this.innerHeight,
            this.ground,
            this.rightTank,
            this.leftTank,
            this.wind,
        );
        virtualBullet.move();
        while (!virtualBullet.isHit(this.ctx)) {
            virtualBullet.move();
        }
        return { hitX: virtualBullet.x, isTankHit: virtualBullet.isTankHit };
    }

    onFire = (weaponType: TWeapon) => {
        if (!this.leftTank || !this.rightTank || !this.ground || !weaponType) return;
        if (this.simulation) {
            this.simulation.play({
                kind: 'fire',
                slot: weaponSlot(weaponType),
                angle: this.leftTank.gunpointAngle,
                power: this.leftTank.power,
            });
            return;
        }
        this.fire(this.leftTank, this.rightTank, this.ground, weaponType);
    };

    fire = (activeTank: Tank, targetTank: Tank, ground: Ground, weaponType: TWeapon) => {
        if (this.isPaused || this.isOver) return;
        this.lastShooterIsLeft = activeTank === this.leftTank;
        // Новая запись пути (issue #543) — видимую (закоммиченную) трассу не трогает,
        // та остаётся на арене, пока этот выстрел не долетит (см. moveBullet).
        (this.lastShooterIsLeft ? this.ownGhostTrail : this.enemyGhostTrail).beginRecording();
        this.callbacks.onShotStart?.();
        this.activateMode('fire');
        // Тип оружия задаёт спеку взрыва (issue #483) — Bullet читает из неё числа
        // в drawExplosion/draw. Спека разделяется по ссылке (общий объект на тип).
        const spec = weaponSpecFor(weaponType.kind);
        this.trailColor = spec.trail.color;
        this.bullet = new Bullet(
            this.innerWidth,
            this.innerHeight,
            ground,
            activeTank,
            targetTank,
            this.wind,
            spec,
        );
        if (this.callbacks.onBattleEvent) {
            const arsenal = this.lastShooterIsLeft
                ? this.allWeapons.leftTankWeapons
                : this.allWeapons.rightTankWeapons;
            this.events.fire({
                side: this.lastShooterIsLeft ? 'player' : 'enemy',
                weapon: weaponType.kind,
                slot: arsenal.indexOf(weaponType),
                x: this.bullet.x,
                y: this.bullet.y,
                angle: activeTank.gunpointAngle,
                power: activeTank.power,
                flightMs: this.estimateFlightMs(activeTank, targetTank, ground),
                width: this.innerWidth,
            });
        }
        this.scene?.shots.fire(activeTank, this.bullet, this.lastFrameTs);
        this.playEffect('fire');
        activeTank.fire(weaponType);
    };

    /** Прогноз старого полёта на копии снаряда, без событий и без изменения танков. */
    private estimateFlightMs(active: Tank, target: Tank, ground: Ground): number {
        if (!this.ctx) return 0;
        const probe = new Bullet(
            this.innerWidth,
            this.innerHeight,
            ground,
            active,
            target,
            this.wind,
        );
        let steps = 0;
        do {
            probe.move();
            steps++;
        } while (steps < 4096 && !probe.isHit(this.ctx));
        return steps * BASE_FRAME_INTERVAL_MS;
    }

    setPaused(paused: boolean) {
        if (this.isOver || this.destroyed || this.isPaused === paused) return;
        this.isPaused = paused;
        if (this.simulation) this.simulation.setPaused(paused);
        else this.events.pause(paused);
        if (paused) {
            this.pausedAt = performance.now();
            if (this.rafTimerId !== undefined) cancelAnimationFrame(this.rafTimerId);
            this.rafTimerId = undefined;
        } else {
            this.pausedMs += performance.now() - this.pausedAt;
            if (this.resizePending) this.applyResize();
            if (this.ctx) this.rafTimerId = requestAnimationFrame(this.animate);
        }
    }

    activateMode(mode: TGameMode) {
        switch (mode) {
            case 'fire':
                this.isFireMode = true;
                this.isAngleMode = false;
                this.isMoveMode = false;
                break;
            case 'angle':
                if (this.simulation && this.isMoveMode) return;
                if (!this.isFireMode) {
                    this.isAngleMode = true;
                    this.isMoveMode = false;
                }
                break;
            case 'move':
                if (!this.isFireMode) {
                    this.isMoveMode = true;
                    this.isAngleMode = false;
                }
                break;
            case 'idle':
            default:
                this.isFireMode = false;
                this.isAngleMode = false;
                this.isMoveMode = false;
        }
        this.reflectMode();
    }

    /** Режим движка наружу — атрибутом на канвасе, ОДИН раз на переход (не в кадре).
     *  Без него состояние живёт только в полях класса, и e2e ждали выхода из
     *  стартового `fire` хардкод-паузой `waitForTimeout(400)` — таймер вместо
     *  сигнала, то есть флейк на медленном CI. Пишем ФАКТИЧЕСКИЙ режим, а не
     *  запрошенный: `angle`/`move` при активном `fire` игнорируются выше, и
     *  запрошенное значение соврало бы. */
    private reflectMode() {
        const el = this.canvasRef.current;
        if (!el) return;
        el.dataset.engineMode = this.isFireMode
            ? 'fire'
            : this.isAngleMode
              ? 'angle'
              : this.isMoveMode
                ? 'move'
                : 'idle';
    }

    isIdleMode() {
        return !this.isFireMode && !this.isAngleMode && !this.isMoveMode;
    }

    /**
     * Замораживает бой по концу боя (в отличие от `destroy` — не рвёт resize и не
     * освобождает движок, сцена остаётся видимой под модалкой). Останавливает цикл
     * rAF (бот больше не ходит), поднимает `isOver` — обработчики ввода в
     * `GameCanvas` по нему гасят выстрелы/манёвры после game over.
     */
    stop() {
        this.isOver = true;
        if (!this.simulation || this.simulation.stage === 'over') this.events.end();
        if (this.rafTimerId !== undefined) {
            cancelAnimationFrame(this.rafTimerId);
            this.rafTimerId = undefined;
        }
    }

    destroy() {
        this.destroyed = true;
        if (this.isPaused) this.events.pause(false);
        if (this.rafTimerId !== undefined) {
            cancelAnimationFrame(this.rafTimerId);
            this.rafTimerId = undefined;
        }
        if (this.resizeRafId !== undefined) {
            cancelAnimationFrame(this.resizeRafId);
            this.resizeRafId = undefined;
        }
        this.resizeObserver?.disconnect();
        this.resizeObserver = undefined;
    }
}
