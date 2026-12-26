'use client';

import { type Ref, useEffect, useEffectEvent, useImperativeHandle, useRef, useState } from 'react';
import { SkyBackground } from '../sky-background';
import { PrecipitationLayer } from '../precipitation-layer';
import { WindDustLayer } from '../wind-dust-layer';
import { floor } from '@/shared/lib/canvas';
import { createSeededRandom } from '@/shared/lib/random';
import { getPlayerSettings } from '@/shared/lib/player-settings';
import { useI18n } from '@/shared/lib/i18n';
import { DAILY_SEED_PATTERN, POWER_MAX } from '@/shared/config';
import type {
    TBotLevel,
    TBattleDispatch,
    TBattleEvent,
    TBattleEventSink,
    TVersus,
    TWorld,
} from '@/shared/model';
import { BattleInput, KEY_ACTIONS } from '../../model/battle-input';
import { followRoom, restoreMoves, type TRoomPort } from '../../model/room-driver';
import type { TShotStrip } from '../../lib/wow/shot-strip';
import type { TReplayV6 } from '@/entities/replays';
import { useBattleAudio } from '../../lib/use-battle-audio';
import { clampPower } from '../../lib/power';
import { battleAtan2, battleSqrt } from '../../lib/battle-math';
import { arenaProjection } from '../../lib/arena-insets';
import { ChatBubble, Rival, type TBotReply } from '@/entities/bot-messages';
import { getStoredTankSkinId, selectTankSkinForSeed, TankEmblem } from '@/entities/tank-skins';
import {
    projectBattleEvent,
    selectIsBotTurn,
    useGameStore,
    type TSide,
} from '../../model/game.store';
import { battleRules, dealBattleWeapons } from '../../model/battle-rules';
import { GamePlay } from '../../lib/game-play';
import type { TShotResult } from '../../lib/battle-round';
import { DamageNumber, type TDamageHit } from '../damage-number';
import { dealWeapons } from '../../lib/weapons';
import { createFxRandom } from '../../lib/fx-random';
import { calculateDragAim } from '../../lib/drag-aim';
import { installGameDebugHook, uninstallGameDebugHook } from '../../lib/game-debug';
import {
    calculateGestureAim,
    clampBubbleAnchorY,
    isPointInGestureZone,
    isValidGestureZone,
    type TGestureZone,
} from '../../lib/gesture-aim';
import { attachGestureGuard } from '../../lib/gesture-guard';
import { resolveKeyboardIntent } from '../../lib/keyboard-scheme';
import { useAimHintSeen } from '../../lib/aim-hint';
import { GestureOverlay, type TGestureVisual } from '../gesture-overlay';
import { AimHint, AimHintAnnouncer } from '../aim-hint';

type TDragState = {
    pointerId: number;
    startX: number;
    startY: number;
    /** Левый/верхний угол контейнера канваса — клиентские координаты → локальные. */
    containerLeft: number;
    containerTop: number;
};

/**
 * Приблизительная высота чат-бабла бота (шапка «skull + имя» + 1–2 строки текста +
 * паддинги + хвост) — для клэмпа `clampBubbleAnchorY`: точная высота зависит от
 * длины конкретной реплики, оценка держит бабл выше верхнего HUD с запасом, а не
 * впритык.
 */
const BUBBLE_HEIGHT_ESTIMATE = 100;

/**
 * Инсеты зоны жеста по брейкпоинтам (Tailwind arbitrary values) — единственный
 * источник правды геометрии зоны: от неё зависят гейт старта оттяжки
 * (`isPointInGestureZone`) и клэмп бабла (`clampBubbleAnchorY`).
 *
 * Значения по брейкпоинтам: <768 — 242/196, ≥768 (md) — 128/168, ≥992 (lg) —
 * 128/124, ≥1200 (xl) — 98/124.
 *
 * Верхний инсет считается от ФАКТИЧЕСКОГО низа `top-hud`, а не от высоты самой
 * полосы (#557): обёртка HUD несёт внешний паддинг `p-2.5` (+10px сверху и
 * снизу), поэтому на xl низ панели — 98px (78 + 20), а не 78. Раньше инсет
 * брал только полосу, и верхние 20px зоны прицеливания лежали под панелью.
 * По той же причине lg-диапазон (992–1199) больше не переключается на
 * xl-значение: полоса там ещё в двухрядном md-составе (~122px), и остаётся
 * md-инсет 128.
 *
 * ⚠️ «Ровно фактическая высота» — это про xl и только про него (ревью #557):
 * там обе полосы фиксированы (HUD `xl:h-[78px]`+20 паддинга = 98, дека
 * `xl:h-[124px]` = 124), и инсеты совпадают с ними до пикселя. Остальные
 * значения — ЗАПАС В БЕЗОПАСНУЮ СТОРОНУ поверх фактической высоты, потому что
 * там полосы content-sized и растут от контента (перенос ряда, safe-area на
 * мобиле). Замер на dev (`/game?seed=42`, высота 900): 390 — низ HUD 168 при
 * инсете 242, дека 153 при инсете 196; 768/1024 — дека 82 при инсетах 168/124.
 * Перекрытия нет ни в одном кадре — зона лишь меньше теоретического максимума.
 * Поэтому «подгонять» числа под замер одного вьюпорта нельзя: запас держит
 * кадры, где полоса выше (узкие телефоны, safe-area, длинный ник).
 *
 * Общими с версткой HUD/деки токенами их не сделать: на мобилке/планшете полосы
 * content-sized — фиксированного числа, на которое можно сослаться, у них нет.
 * Поэтому — одна документированная константа и правило:
 * ⚠️ меняешь высоту `TopHud`/`GameControls` (включая паддинги обёрток) — правь
 * эти инсеты (и верхний инсет `AimHint`, привязанный к тем же брейкпоинтам).
 * Расхождение ловит e2e `gesture-zone-hud-budget.spec.ts` — и сверху (низ HUD vs
 * верх зоны), и снизу (низ зоны vs верх палубы, ревью #557); прежние e2e ловили
 * лишь горизонтальный overflow и видимость лока, но НЕ вертикальное
 * выравнивание зоны.
 */
const GESTURE_ZONE_INSET =
    'top-[242px] right-[10px] bottom-[196px] left-[10px] md:top-[128px] md:bottom-[168px] lg:bottom-[124px] xl:top-[98px]';

type TGameCanvasProps = {
    ref?: Ref<TGameCanvasHandle>;
    network?: TRoomPort;
    world?: TWorld;
    versus?: TVersus;
    onBattleEvent?: TBattleEventSink;
    onPauseChange?: (paused: boolean) => void;
    onResult?: (result: TShotResult) => void;
    onBestShot?: (shot: TShotStrip) => void;
    onRisk?: (risk: boolean) => void;
    botLevel?: TBotLevel;
    onRematch?: (map: 'new' | 'same') => void;
    paused?: boolean;
    field?: { width: number; height: number; insets: { top: number; bottom: number } };
    wow?: boolean;
    seed?: number | string;
};

/** Старые кнопки палубы и новые команды вызывают один диспетчер. */
export type TGameCanvasHandle = {
    dispatch: TBattleDispatch;
    getBattleRecord?: () => TReplayV6 | undefined;
    fire: () => void;
    moveLeft: () => void;
    moveRight: () => void;
};

// Передаём ref как обычный проп React 19. В обёртке forwardRef колбэки
// useEffectEvent здесь читали язык первого кадра до конца боя.
export function GameCanvas({
    ref,
    seed,
    network,
    world,
    versus,
    field,
    wow,
    onBattleEvent,
    onPauseChange,
    onResult,
    onBestShot,
    onRisk,
    botLevel,
    onRematch,
    paused = false,
}: TGameCanvasProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const zoneRef = useRef<HTMLDivElement>(null);
    const gameRef = useRef<GamePlay | null>(null);
    const inputRef = useRef<BattleInput | null>(null);
    const rematch = useEffectEvent((map: 'new' | 'same') => onRematch?.(map));
    const publishResult = useEffectEvent((result: TShotResult) => onResult?.(result));
    const publish = useEffectEvent((event: TBattleEvent) => {
        if (event.type === 'pause') onPauseChange?.(event.paused);
        onBattleEvent?.(event);
    });
    const { locale } = useI18n();
    const getLocale = useEffectEvent(() => locale);
    const dragRef = useRef<TDragState | null>(null);
    // После тач-жеста браузер шлёт синтетический click — глотаем его,
    // чтобы тап/оттяжка не приводили к повторному выстрелу мышиной схемой.
    const suppressClickRef = useRef(false);

    // Сид боя фиксируем один раз на монтирование: тот же сид получают и движок
    // (рельеф/ветер/бот), и фоновое небо (`SkyBackground`) — пресет и стартовое
    // положение облаков совпадают с боем. Без seed-пропа — случайный бой (Date.now).
    const [classicSky, setClassicSky] = useState(!wow);
    const [battleSeed] = useState<number | string>(() => seed ?? Date.now());
    const linked = !!network;
    useBattleAudio(battleSeed, wow, true, world);
    // Скины танков (issue #481): свой — из сохранённого предпочтения (читается
    // один раз на старте боя, как и battleSeed — смена скина в настройках
    // подхватится следующим боем), бот — детерминированно от сида боя, чтобы
    // тот же сид давал тот же вид соперника и в реплее.
    const [leftSkinId] = useState(() => getStoredTankSkinId());
    // Бот — из палитр, отличных от палитры игрока, чтобы цвета «свой/чужой» не
    // сливались (см. `selectTankSkinForSeed`); детерминированно от сида боя.
    const [rightSkinId] = useState(() => selectTankSkinForSeed(battleSeed, leftSkinId));

    const [botBubble, setBotBubble] = useState<{ reply: TBotReply; x: number; y: number } | null>(
        null,
    );
    // Число урона над задетым танком (issue #549) — местное состояние (как
    // botBubble): само событие происходит здесь же, в GameCanvas, кросс-дерева
    // (верхний HUD) сигналит только `lastHit` в сторе (см. `recordHit`).
    const [damageNumber, setDamageNumber] = useState<TDamageHit | null>(null);
    // Визуал жеста (луч, кольцо) — обновляется на pointermove, живёт в DOM-оверлее.
    const [gestureVisual, setGestureVisual] = useState<TGestureVisual | null>(null);
    // Разовая подсказка прицеливания (#565): показана один раз, факт «видел»
    // переживает перезагрузку (localStorage). Раньше обучающие строки висели в чипе
    // на каждом жесте каждого боя.
    const aimHintSeen = useAimHintSeen();

    const arenaInsets = useGameStore((s) => s.arenaInsets);
    // Ветер боя — небу: облака плывут по нему, а не всегда вправо (#518). Значение
    // постоянно весь бой (`generateWind` на старте), поэтому сцена не пересоздаётся.
    const wind = useGameStore((s) => s.wind);

    const increasePower = useGameStore((s) => s.increasePower);
    const decrementMoves = useGameStore((s) => s.decrementMoves);
    const applyDamage = useGameStore((s) => s.applyDamage);
    const recordHit = useGameStore((s) => s.recordHit);
    const recordPlayerHit = useGameStore((s) => s.recordPlayerHit);
    const isGameOver = useGameStore((s) => s.isGameOver);
    const setWeapons = useGameStore((s) => s.setWeapons);
    const selectWeapon = useGameStore((s) => s.selectWeapon);
    const setGameOver = useGameStore((s) => s.setGameOver);
    const startGame = useGameStore((s) => s.startGame);
    const resetGame = useGameStore((s) => s.resetGame);
    const setBattleSeed = useGameStore((s) => s.setBattleSeed);
    const setBattleField = useGameStore((s) => s.setBattleField);
    const setTurn = useGameStore((s) => s.setTurn);
    const setWind = useGameStore((s) => s.setWind);
    const announceWindShift = useGameStore((s) => s.announceWindShift);
    const setPhase = useGameStore((s) => s.setPhase);
    const fireStore = useGameStore((s) => s.fire);
    const turn = useGameStore((s) => s.turn);
    const phase = useGameStore((s) => s.phase);
    // Ход бота (handoff «Ход бота»): арена в маджента-рамке весь ход соперника —
    // включая его собственный полёт снаряда (turn не флипается обратно, пока
    // снаряд бота не долетит, см. `changeActiveTank`). Бой окончен — рамки нет,
    // финал закрывает GameOverDialog.
    const isBotTurn = versus?.mode !== 'duel' && selectIsBotTurn({ turn, phase });
    // Разовая подсказка активна: не видена, не ход бота, бой не окончен. Один
    // источник для визуальной плашки `AimHint` и всегда-смонтированного
    // `AimHintAnnouncer` — визуал и анонс не должны разъехаться по условию.
    const selected = useGameStore((s) => s.selectedWeapon);
    const aimHintActive = !wow && !aimHintSeen && !isBotTurn && !isGameOver;

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        // Фазовая машина верхнего HUD (handoff «Состояние») — старт боя ДО
        // setBattleSeed/setWeapons ниже: startGame сбрасывает battleSeed/battleField
        // в null, следующие строки тут же наполняют их заново.
        startGame();
        // Размер бэкинг-стора canvas (dpr, resize) полностью на стороне GamePlay.fit().
        setBattleSeed(battleSeed);
        const daily = typeof battleSeed === 'string' && DAILY_SEED_PATTERN.test(battleSeed);
        // Вызов задаёт уровень явно. У дня, пары, просмотра и классики
        // собственные правила, они не читают и не пополняют память соперника.
        const rival =
            wow && !daily && !versus && !network && botLevel === undefined
                ? new Rival(getPlayerSettings().botLevel)
                : undefined;
        const rules = wow
            ? battleRules(
                  versus?.mode === 'team'
                      ? 5
                      : versus || daily
                        ? 1
                        : (botLevel ?? rival?.level ?? 1),
              )
            : undefined;
        const allWeapons = rules ? dealBattleWeapons(rules) : dealWeapons();
        setWeapons(allWeapons.leftTankWeapons);
        selectWeapon(allWeapons.leftTankWeapons[0]);

        const log = network?.read();
        const restore = log ? restoreMoves(log, Date.now()) : undefined;
        let opening = false;
        const game = new GamePlay(
            canvasRef,
            allWeapons,
            {
                rival,
                // Попадание снимает урон оружия с HP того танка, в который попали
                // (HP-модель, GDD §2.5): левый танк — игрок, правый — бот.
                onBattleEvent: (event) => {
                    rival?.remember(event);
                    if (
                        opening &&
                        (event.type === 'shot' ||
                            event.type === 'move' ||
                            (event.type === 'aim' && event.active))
                    ) {
                        opening = false;
                        setBotBubble(null);
                    }
                    if (rules) {
                        projectBattleEvent(event, game.simulation);
                        if (event.type === 'turn' && event.pilot !== undefined)
                            inputRef.current?.prepareTurn();
                        if (event.type === 'damage') {
                            const fit = arenaProjection(
                                game.innerWidth,
                                game.innerHeight,
                                canvas.getBoundingClientRect(),
                            );
                            const tank = event.target === 'player' ? game.leftTank : game.rightTank;
                            setDamageNumber({
                                target: event.target,
                                amount: event.amount,
                                x: fit.x + game.screenX(tank?.pose?.x ?? event.x) * fit.scale,
                                y: fit.y + game.screenY(tank?.pose?.y ?? event.y) * fit.scale,
                            });
                        }
                    } else if (event.type === 'end') {
                        useGameStore.setState({ replayV6: game.classicReplay });
                    }
                    publish(event);
                },
                onMoveEnd: () => {
                    inputRef.current?.afterMove();
                    setPhase('aiming');
                },
                onResult: (result) => publishResult(result),
                onRisk,
                onBestShot,
                getLocale: () => getLocale(),
                effectsEnabled: () => getPlayerSettings().fxOn,
                onTankHit: ({ hittedIsLeft, leftActive, power, x, y }) => {
                    const target: TSide = hittedIsLeft ? 'player' : 'enemy';
                    // При добивании applyDamage уже фиксирует итоговую точность.
                    if (leftActive && !hittedIsLeft) recordPlayerHit();
                    applyDamage(target, power);
                    // Число урона в месте события (#549) + сигнал верхнему HUD
                    // (вспышка HP-полосы задетой стороны, `top-hud.tsx`).
                    setDamageNumber({ target, amount: power, x, y });
                    recordHit(target);
                },
                onGameOverCheck: ({ leftWeapons, rightWeapons }) => {
                    if (!leftWeapons && !rightWeapons && !game.isFireMode) {
                        setGameOver();
                    }
                },
                onMovesChange: (delta) => {
                    if (delta < 0) decrementMoves();
                },
                onPowerChange: (delta) => increasePower(delta),
                onBotReply: (reply) => {
                    const bot = game.rightTank;
                    if (!bot) return;
                    opening = !!reply.opening;
                    if (opening) {
                        setBotBubble({ reply, x: 0, y: 0 });
                        return;
                    }
                    // Bubble всегда над танком бота (справа). Эмитится не на каждый
                    // выстрел: свой промах/самострел бот молчит (см. game-play.emitBotReply).
                    // Клэмп по зоне жеста (handoff: бабл «не заходит в полосы HUD») —
                    // та же зона, что и у чипа прицела, её верхняя граница совпадает с
                    // низом верхнего оверлея на любом брейкпоинте.
                    // Оставляем место под языки огня и всплывающее число урона.
                    const containerRect = canvasRef.current?.getBoundingClientRect();
                    const fit = arenaProjection(game.innerWidth, game.innerHeight, containerRect);
                    const rawY =
                        fit.y +
                        (wow ? game.screenY(bot.y - bot.tankHeight) : bot.y - bot.tankHeight) *
                            fit.scale -
                        (wow ? 48 + 90 * bot.scale * fit.scale : 0);
                    const zoneRect = zoneRef.current?.getBoundingClientRect();
                    const y =
                        containerRect && zoneRect
                            ? clampBubbleAnchorY(
                                  rawY,
                                  {
                                      top: zoneRect.top - containerRect.top,
                                      bottom: zoneRect.bottom - containerRect.top,
                                      left: zoneRect.left - containerRect.left,
                                      right: zoneRect.right - containerRect.left,
                                  },
                                  BUBBLE_HEIGHT_ESTIMATE,
                              )
                            : rawY;
                    const center = bot.x + bot.tankWidth / 2;
                    const x = fit.x + (wow ? game.screenX(center) : center) * fit.scale;
                    setBotBubble({
                        reply,
                        x: wow
                            ? Math.max(
                                  91,
                                  Math.min((containerRect?.width ?? game.innerWidth) - 91, x),
                              )
                            : x,
                        y,
                    });
                },
                // Логический размер поля и инсеты safe-зоны этого боя — пишем в
                // реплей вместе с seed: рельеф генерится внутри зоны, без инсетов
                // воспроизведение получит другой рельеф (#454).
                onFieldInit: ({ width, height, insets }) => {
                    setBattleField(width, height, insets);
                    if (restore?.length && game.simulation) {
                        const { hp, shots, hits } = game.simulation.events;
                        useGameStore.setState({
                            hp: { ...hp },
                            shotsFired: shots,
                            hits,
                            windRevealed: shots > 0,
                        });
                    }
                    if (versus) inputRef.current?.prepareTurn();
                    else if (rules && game.leftTank) {
                        const angle = -Math.PI / 4;
                        const power = clampPower(Math.round(battleSqrt(width * 0.05)) + 1);
                        game.leftTank.gunpointAngle = angle;
                        game.leftTank.power = power;
                        useGameStore.setState({ angle, power });
                    }
                },
                // Верхний HUD (handoff «Состояние»): ветер — один раз при старте
                // боя, ход и лок ввода — на каждой передаче/выстреле.
                onWindInit: (wind) => setWind(wind),
                // Буря сменила ветер в середине боя (#547): обновляем значение в HUD
                // и поднимаем плашку «ветер изменился» — смена обязана быть видимой,
                // иначе читается как баг (§7.8).
                onWindChange: (wind) => {
                    setWind(wind);
                    announceWindShift();
                },
                onTurnChange: (turn) => setTurn(turn),
                // fireStore сама решает, раскрывать ли ветер (только из aiming,
                // см. game.store.fire) — тот же вызов годится и для игрока, и для
                // бота: у обоих выстрел — это переход aiming → flight.
                onShotStart: () => fireStore(),
                onShotEnd: () => setPhase('aiming'),
                onSceneFallback: () => setClassicSky(true),
            },
            createSeededRandom(battleSeed),
            // Отдельный поток для косметики (частицы, тряска): их FPS-зависимое
            // потребление random не должно сдвигать выборки бота (см. GamePlay).
            createFxRandom(battleSeed),
            // Сид боя — модели света сцены (#545): тот же сид, что у неба
            // (`SkyBackground`), поэтому тень/тонировка согласованы с диском светила.
            {
                leftSkinId,
                rightSkinId,
                seed: battleSeed,
                wow,
                rules,
                fixedLogicalSize: field,
                world,
                versus,
                restore,
                controllers: network
                    ? [
                          network.seat === 0 ? 'local' : 'remote',
                          network.seat === 1 ? 'local' : 'remote',
                      ]
                    : undefined,
            },
        );
        if (field) game.setArenaInsets(field.insets);
        gameRef.current = game;
        inputRef.current = new BattleInput(game, {
            network: network && {
                canPlay: (seq) => network.canPlay(network.no, seq),
                submit: (seq, move) => network.submit(network.no, seq, move),
            },
            clearGesture: () => {
                const drag = dragRef.current;
                dragRef.current = null;
                if (drag && canvas.hasPointerCapture?.(drag.pointerId))
                    canvas.releasePointerCapture(drag.pointerId);
                setGestureVisual(null);
            },
            rematch: (map) => rematch(map),
        });
        const advance = network && followRoom(game, inputRef.current, network);
        const timer = advance && window.setInterval(() => advance(performance.now()), 80);
        game.loadImages();
        // Стартовый прицел для уже загруженных изображений и синхронных адаптеров.
        if (game.leftTank) {
            const state = useGameStore.getState();
            game.leftTank.gunpointAngle = state.angle;
            game.leftTank.power = state.power;
        }
        // Read-only e2e-хук (issue #456): барьер safe-зоны/пропорций читает
        // прямоугольники корпуса танков через window.__gameDebug — у канваса
        // нет DOM-узла на танк, который снял бы Playwright boundingBox().
        installGameDebugHook(() => gameRef.current);

        return () => {
            if (timer !== undefined) window.clearInterval(timer);
            game.destroy();
            gameRef.current = null;
            inputRef.current = null;
            uninstallGameDebugHook();
            resetGame();
            setBotBubble(null);
            setDamageNumber(null);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!!gameRef.current?.isPaused !== paused)
            inputRef.current?.dispatch({ type: paused ? 'pause' : 'resume' });
    }, [paused]);

    useEffect(() => {
        if (wow && selected) gameRef.current?.selectCharge(selected.kind);
    }, [selected, wow]);

    // Защита от конфликтов жестов: гасим iOS pinch-zoom (gesture*) и мультитач
    // на самом Canvas. touch-action: none (класс touch-none) закрывает остальное.
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        return attachGestureGuard(canvas);
    }, []);

    // Конец боя по HP наступает при живых арсеналах (добивание), о чём движок сам
    // не знает — замораживаем его по isGameOver стора: rAF-цикл встаёт (бот не
    // дострелит «в труп»), а ввод гасится по game.isOver ниже. Иначе бой продолжался
    // бы за открытой модалкой и писал пост-смертные ходы в реплей.
    useEffect(() => {
        // Первый рендер при переходе из реплея ещё видит финиш плеера.
        // Эффект инициализации выше к этому моменту уже начал новый бой.
        if (isGameOver && useGameStore.getState().isGameOver) gameRef.current?.stop();
    }, [isGameOver]);

    // Подпись у ствола (hover мышью, #565) гаснет при выстреле: снаряд в полёте —
    // целиться нечем, значения угла уже ни на что не влияют.
    useEffect(() => {
        if (phase === 'flight') {
            gameRef.current?.setBarrelReadoutVisible(false);
        }
    }, [phase]);

    // Инсеты арены → движок (контракт safe-зоны, #453): оверлеи публикуют свои
    // высоты в стор (`useArenaInset`), движок хранит производную свободную зону.
    // Тот же паттерн store→engine, что и синк угла/мощности выше: React-состояние
    // не участвует в кадровом цикле, движок держит зону в поле `arenaZone`. Рельеф
    // при этом выводит свою полосу из тех же инсетов напрямую (`computeTerrainHeights`
    // в `Ground`, #454), а клэмпы жеста/пузыря — из DOM-узла `zoneRef` ниже.
    useEffect(() => {
        gameRef.current?.setArenaInsets(field?.insets ?? arenaInsets);
    }, [arenaInsets, field]);

    useEffect(() => {
        function onKeyDown(e: KeyboardEvent) {
            const input = inputRef.current;
            if (
                !input ||
                gameRef.current?.isPaused ||
                e.defaultPrevented ||
                e.isComposing ||
                (e.target instanceof Element && e.target.closest('[role=dialog]')) ||
                e.altKey ||
                e.metaKey
            )
                return;
            const active = document.activeElement;
            if (active?.closest('input, textarea, select, [contenteditable=true], [role=dialog]'))
                return;
            if (e.key === 'Escape' && !e.ctrlKey && !e.repeat) {
                if (input.dispatch({ type: dragRef.current ? 'cancel' : 'pause' }))
                    e.preventDefault();
                return;
            }
            if (e.key === 'Backspace' && !e.ctrlKey) {
                if (input.dispatch({ type: 'cancel' })) e.preventDefault();
                return;
            }
            const intent = resolveKeyboardIntent(e.key, e.ctrlKey);
            if (!intent || (intent === 'fire' && active?.closest('button, a, [role=button]')))
                return;
            if (e.repeat && (intent === 'fire' || intent.startsWith('move-'))) {
                e.preventDefault();
                return;
            }
            if (input.dispatch(KEY_ACTIONS[intent])) e.preventDefault();
        }
        function onVisibilityChange() {
            if (!document.hidden) return;
            if (linked) cancelDrag();
            else inputRef.current?.dispatch({ type: 'pause' });
        }
        function cancelDrag() {
            if (dragRef.current) inputRef.current?.dispatch({ type: 'cancel' });
        }
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('blur', cancelDrag);
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('blur', cancelDrag);
            document.removeEventListener('visibilitychange', onVisibilityChange);
        };
    }, [linked]);

    const dispatch: TBattleDispatch = (action) => inputRef.current?.dispatch(action) ?? false;
    useImperativeHandle(ref, () => ({
        dispatch,
        getBattleRecord: () => gameRef.current?.getBattleRecord(),
        fire: () => dispatch({ type: 'fire' }),
        moveLeft: () => dispatch({ type: 'move', direction: -1 }),
        moveRight: () => dispatch({ type: 'move', direction: 1 }),
    }));

    return (
        <div className={linked ? 'room-field' : 'relative h-full w-full'}>
            {/* Слоистое небо под рельефом (#479): отдельный канвас за игровым.
                Игровой канвас прозрачен (`clearRect` открывает это небо вместо
                чёрного фона), поэтому `bg-bg` с него снят. */}
            {classicSky && (
                <SkyBackground
                    paused={paused}
                    seed={battleSeed}
                    wind={wind}
                    className="absolute inset-0"
                />
            )}
            <canvas
                ref={canvasRef}
                // Точка входа e2e к состоянию движка: `GamePlay.activateMode` пишет сюда
                // `data-engine-mode` на каждом переходе, и тесты ждут выхода из стартового
                // `fire` по сигналу, а не по таймеру.
                data-testid="game-canvas"
                className={`game-canvas relative block h-full w-full touch-none${wow || field ? ' object-contain' : ''}`}
                onPointerDown={(e) => {
                    // Мышь оставляем на своей схеме (движение — угол, клик — выстрел);
                    // жест «оттяни и отпусти» — для touch/pen.
                    if (e.pointerType === 'mouse') {
                        // Настоящий клик мыши всегда начинается с mouse-pointerdown —
                        // снимаем возможное залипшее подавление: после полного драга
                        // (не тапа) синтетический click не приходит и флаг остаётся true.
                        suppressClickRef.current = false;
                        return;
                    }
                    suppressClickRef.current = true;
                    if (dragRef.current || !inputRef.current?.available) return;
                    const containerRect = e.currentTarget.getBoundingClientRect();
                    const zoneRect = zoneRef.current?.getBoundingClientRect();
                    const measured: TGestureZone | null = zoneRect
                        ? {
                              top: zoneRect.top,
                              bottom: zoneRect.bottom,
                              left: zoneRect.left,
                              right: zoneRect.right,
                          }
                        : null;
                    // Вырожденную зону (короткий landscape: оверлеи перекрылись) не
                    // применяем — гейт fail-open, иначе целиться нельзя вовсе.
                    const zone = measured && isValidGestureZone(measured) ? measured : null;
                    // Оттяжку можно начинать только внутри зоны жеста (handoff):
                    // старт на элементах HUD/палубе прицеливание не начинает.
                    if (zone && !isPointInGestureZone({ x: e.clientX, y: e.clientY }, zone)) return;
                    if (!inputRef.current.beginGesture()) return;
                    dragRef.current = {
                        pointerId: e.pointerId,
                        startX: e.clientX,
                        startY: e.clientY,
                        containerLeft: containerRect.left,
                        containerTop: containerRect.top,
                    };
                    try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                        // синтетические события (эмуляция) не имеют активного pointerId
                    }
                }}
                onPointerMove={(e) => {
                    const drag = dragRef.current;
                    if (!drag || drag.pointerId !== e.pointerId) return;
                    const aim = calculateGestureAim(
                        { x: drag.startX, y: drag.startY },
                        { x: e.clientX, y: e.clientY },
                        { deterministic: !!wow },
                    );
                    if (!aim || !inputRef.current?.updateGesture(aim.angle, aim.power)) return;
                    const originX = drag.startX - drag.containerLeft;
                    const originY = drag.startY - drag.containerTop;
                    const fingerX = e.clientX - drag.containerLeft;
                    const fingerY = e.clientY - drag.containerTop;
                    const shown = gameRef.current?.simulation?.assisted
                        ? useGameStore.getState()
                        : aim;
                    setGestureVisual({
                        originX,
                        originY,
                        fingerX,
                        fingerY,
                        angle: shown.angle,
                        power: shown.power,
                        isMax: shown.power === POWER_MAX,
                    });
                }}
                onPointerUp={(e) => {
                    const drag = dragRef.current;
                    if (!drag || drag.pointerId !== e.pointerId) return;
                    const aim = calculateDragAim(
                        { x: drag.startX, y: drag.startY },
                        { x: e.clientX, y: e.clientY },
                        { deterministic: !!wow },
                    );
                    if (aim && inputRef.current?.updateGesture(aim.angle, aim.power)) {
                        inputRef.current.releaseGesture();
                    } else dispatch({ type: 'cancel' });
                }}
                onPointerCancel={(e) => {
                    if (e.pointerId === dragRef.current?.pointerId) dispatch({ type: 'cancel' });
                }}
                onLostPointerCapture={(e) => {
                    if (e.pointerId === dragRef.current?.pointerId) dispatch({ type: 'cancel' });
                }}
                onContextMenu={(e) => {
                    e.preventDefault();
                    dispatch({ type: 'cancel' });
                }}
                onMouseMove={(e) => {
                    const game = gameRef.current;
                    const tank = game?.simulation?.activeTank ?? game?.leftTank;
                    if (dragRef.current || !tank || !game?.ctx || game.isPaused) return;
                    if (!inputRef.current?.available) {
                        game.setBarrelReadoutVisible(false);
                        return;
                    }
                    const rect = e.currentTarget.getBoundingClientRect();
                    const fit = arenaProjection(game.innerWidth, game.innerHeight, rect);
                    const { scale } = fit;
                    const left = rect.left + fit.x;
                    const top = rect.top + fit.y;
                    const angle = (game.simulation ? battleAtan2 : Math.atan2)(
                        floor((e.clientY - top) / scale) -
                            (wow ? game.screenY(tank.gunpointY) : tank.gunpointY),
                        floor((e.clientX - left) / scale) -
                            (wow ? game.screenX(tank.gunpointX) : tank.gunpointX),
                    );
                    game.setBarrelReadoutVisible(dispatch({ type: 'aim', angle }));
                }}
                onWheel={(e) => {
                    if (e.deltaY !== 0) dispatch({ type: 'power', step: e.deltaY > 0 ? -1 : 1 });
                }}
                onMouseLeave={() => {
                    const game = gameRef.current;
                    if (dragRef.current || !game || game.isPaused) return;
                    game.announceAim(useGameStore.getState().selectedWeapon, false);
                    if (game.isAngleMode) game.activateMode('idle');
                    game.setBarrelReadoutVisible(false);
                }}
                onClick={() => {
                    if (suppressClickRef.current) {
                        suppressClickRef.current = false;
                        return;
                    }
                    dispatch({ type: 'fire' });
                }}
            />
            {/* У новой сцены осадки и пыль встроены в общий кадр. */}
            {classicSky && (
                <>
                    <WindDustLayer
                        paused={paused}
                        seed={battleSeed}
                        wind={wind}
                        className="absolute inset-0"
                    />
                    <PrecipitationLayer
                        paused={paused}
                        seed={battleSeed}
                        wind={wind}
                        dimmed={gestureVisual !== null}
                        className="absolute inset-0"
                    />
                </>
            )}
            {/* Зона жеста (handoff): между верхним оверлеем и палубой. Всегда в DOM —
                замеряется на старте оттяжки (гейт старта). Инсеты по брейкпоинтам —
                в `GESTURE_ZONE_INSET` (там же правило синхронизации с высотами HUD/деки). */}
            <div
                ref={zoneRef}
                data-testid="gesture-zone"
                style={
                    wow
                        ? { top: arenaInsets.top, bottom: arenaInsets.bottom, left: 0, right: 0 }
                        : undefined
                }
                aria-hidden
                className={`pointer-events-none absolute ${wow ? 'battle-zone' : GESTURE_ZONE_INSET}`}
            />
            {/* Разовая подсказка прицеливания (#565) у верха зоны — показана один раз,
                гаснет после первого выстрела и не воскресает (localStorage). Не
                показываем на ходе бота и после конца боя. Факт для скринридера несёт
                отдельный, всегда смонтированный `AimHintAnnouncer` (a11y, ревью #574):
                live-region обязан быть в дереве ДО появления текста, поэтому он не
                внутри условной плашки. */}
            <AimHint
                visible={aimHintActive && (!wow || !gestureVisual)}
                top={wow ? arenaInsets.top + 10 : undefined}
            />
            <AimHintAnnouncer active={aimHintActive} />
            <GestureOverlay visual={gestureVisual} />
            {/* Ход бота (handoff): маджента-рамка арены — без предсказания траектории,
                игрок не должен заранее знать, попадёт ли соперник. */}
            {isBotTurn && (
                <div
                    data-testid="arena-turn-ring"
                    aria-hidden
                    className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_3px_var(--color-enemy),inset_0_0_40px_rgba(201,0,255,.28)]"
                />
            )}
            {botBubble && (
                <ChatBubble
                    key={botBubble.reply.opening ? 'opening' : 'shot'}
                    portrait={botBubble.reply.opening ? <TankEmblem enemy /> : undefined}
                    reply={botBubble.reply}
                    className={wow ? 'battle-reply armor-plate' : undefined}
                    x={botBubble.x}
                    y={botBubble.y}
                    // Пока игрок тянет рогатку, реплика гаснет: на телефоне она
                    // накрывала половину арены ровно в момент прицеливания (#527).
                    // Именно гаснет, а не размонтируется — таймер жизни продолжает идти.
                    dimmed={gestureVisual !== null}
                    onExpire={() => setBotBubble(null)}
                />
            )}
            {damageNumber && (
                <DamageNumber
                    // Ключ по координатам и урону попадания: без него повторный хит в
                    // живом инстансе не перезапустил бы CSS-анимацию всплытия — число
                    // молча повисло бы на прежней фазе. Тот же приём, что `key={nonce}`
                    // у трека HP и плашки смены ветра.
                    key={`${damageNumber.x}:${damageNumber.y}:${damageNumber.amount}`}
                    hit={damageNumber}
                    className={
                        wow
                            ? 'drop-shadow-[0_1px_2px_black] [-webkit-text-stroke:0.6px_black]'
                            : undefined
                    }
                    onExpire={() => setDamageNumber(null)}
                />
            )}
        </div>
    );
}
