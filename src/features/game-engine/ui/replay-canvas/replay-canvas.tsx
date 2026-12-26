'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { TBattleEvent, TBattleEventSink } from '@/shared/model';
import { createSeededRandom } from '@/shared/lib/random';
import { ChatBubble, type TBotReply } from '@/entities/bot-messages';
import { SkyBackground } from '../sky-background';
import { PrecipitationLayer } from '../precipitation-layer';
import type { TReplay, TReplayV6, TReplayMoveV6 } from '@/entities/replays';
import { getPlayerSettings } from '@/shared/lib/player-settings';
import { useI18n } from '@/shared/lib/i18n';
import { battleRules, dealBattleWeapons, weaponSlot } from '../../model/battle-rules';
import { getStoredTankSkinId, selectTankSkinForSeed } from '@/entities/tank-skins';
import { projectBattleEvent, useGameStore } from '../../model/game.store';
import { useBattleAudio } from '../../lib/use-battle-audio';
import { GamePlay } from '../../lib/game-play';
import { arenaProjection } from '../../lib/arena-insets';
import { dealWeapons } from '../../lib/weapons';
import { createFxRandom } from '../../lib/fx-random';
import {
    createReplayEngineAdapter,
    createReplayDriverV6,
    createClassicReplayDriver,
    ReplayDriver,
} from '../../lib/replay-driver';

/**
 * Период опроса готовности движка драйвером, мс. Ход применяется в «покое»
 * между ходами, поэтому точность кадра не нужна — хватает грубого таймера.
 */
const DRIVER_TICK_INTERVAL_MS = 100;
/** Мельче этого рация в уменьшенной записи уже не читается. */
const MIN_RADIO_SCALE = 0.7;

type TReplayCanvasProps = {
    onInvalid?: () => void;
    onCompactReply?: (reply: TBotReply) => void;
    replay: TReplay | TReplayV6;
    wow?: boolean;
    paused?: boolean;
    onBattleEvent?: TBattleEventSink;
};

/**
 * Воспроизведение записанного боя: тот же движок GamePlay на том же seed, но
 * вместо ввода игрока ходы применяет ReplayDriver. Бот в запись не входит —
 * он детерминирован seed'ом и «переигрывает» свои ходы сам.
 */
export function ReplayCanvas({
    replay,
    wow,
    onBattleEvent,
    paused = false,
    onInvalid,
    onCompactReply,
}: TReplayCanvasProps) {
    const { locale } = useI18n();
    const getLocale = useEffectEvent(() => locale);
    const weather = replay.version === 6 || replay.weather === true;
    const world = replay.version === 6 ? replay.world : undefined;
    const versus =
        replay.version === 6 && (replay.mode === 'duel' || replay.mode === 'team')
            ? { mode: replay.mode, first: replay.first, assist: replay.assist }
            : undefined;
    useBattleAudio(replay.seed, wow, weather, world);
    const publish = useEffectEvent((event: TBattleEvent) => onBattleEvent?.(event));
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const gameRef = useRef<GamePlay | null>(null);
    const [classicSky, setClassicSky] = useState(!wow);

    const [botBubble, setBotBubble] = useState<{
        reply: TBotReply;
        x: number;
        y: number;
        fit: ReturnType<typeof arenaProjection>;
    } | null>(null);
    // Ветер ВОСПРОИЗВОДИМОГО боя: движок считает его от сида записи, а слой осадков без
    // него ронял бы снег/дождь строго вертикально — не так, как было в самом бою.
    // Локальное состояние, а не стор: стор реплея держит HUD, и писать туда боевой ветер
    // означало бы смешивать два источника (см. `onWindInit` в `GameCanvas`).
    const [replayWind, setReplayWind] = useState(0);

    const applyDamage = useGameStore((s) => s.applyDamage);
    const setGameOver = useGameStore((s) => s.setGameOver);
    const resetGame = useGameStore((s) => s.resetGame);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        // Скин игрока читаем один раз: он и рисует левый танк, и исключает свою
        // палитру из выбора соперника (контраст «свой/чужой»).
        const playerSkinId = getStoredTankSkinId();
        const rules =
            replay.version === 6 && replay.rulesVersion === 2
                ? battleRules(replay.botLevel)
                : undefined;
        if (rules) useGameStore.getState().startGame();

        const game = new GamePlay(
            canvasRef,
            // Тот же порядок, что у живого боя. Для v6 сервер уже сверил штатные слоты.
            rules ? dealBattleWeapons(rules) : dealWeapons(),
            {
                onBattleEvent: (event) => {
                    if (rules) projectBattleEvent(event, game.simulation, true);
                    publish(event);
                },
                getLocale: () => getLocale(),
                effectsEnabled: () => getPlayerSettings().fxOn,
                onTankHit: ({ hittedIsLeft, power }) => {
                    // У старых ссылок до модели HP проигрываем всю ленту. Новая
                    // классика заканчивается при добивании, до ответного огня.
                    const classic = replay.version === 6 && replay.rulesVersion === 1;
                    applyDamage(hittedIsLeft ? 'player' : 'enemy', power, classic);
                    if (classic && useGameStore.getState().isGameOver) game.stop();
                },
                onGameOverCheck: ({ leftWeapons, rightWeapons }) => {
                    if (!leftWeapons && !rightWeapons && !game.isFireMode) {
                        setGameOver();
                    }
                },
                onSceneFallback: () => setClassicSky(true),
                onWindInit: (wind) => setReplayWind(wind),
                // Смена ветра бурей (#547) — только у записей своей эпохи: у старых
                // `weather:false`, и движок этот колбэк не дёргает вовсе.
                onWindChange: (wind) => setReplayWind(wind),
                onMovesChange: () => {},
                onPowerChange: () => {},
                onBotReply: (reply) => {
                    const bot = game.rightTank;
                    if (!bot) return;
                    const fit = arenaProjection(
                        replay.width,
                        replay.height,
                        canvas.getBoundingClientRect(),
                    );
                    // В маленьком кадре реплику принимает пульт под экраном.
                    if (wow && onCompactReply && fit.scale < MIN_RADIO_SCALE) {
                        onCompactReply(reply);
                        return;
                    }
                    setBotBubble({
                        reply,
                        fit,
                        x: fit.x + game.screenX(bot.x + bot.tankWidth / 2) * fit.scale,
                        y: fit.y + game.screenY(bot.y - bot.tankHeight) * fit.scale,
                    });
                },
            },
            createSeededRandom(replay.seed),
            // Отдельный поток для косметики — как в GameCanvas (см. createFxRandom).
            createFxRandom(replay.seed),
            // Воспроизведение идёт на логическом размере записи, а не экрана:
            // физика в абсолютных пикселях, иначе рельеф/ветер/траектории разойдутся.
            {
                fixedLogicalSize: { width: replay.width, height: replay.height },
                // Скины (issue #481) в запись не пишутся (чисто косметика, см.
                // tank-skin-parity.test.ts) — свой берём из ТЕКУЩЕГО предпочтения
                // (как звук/тема), бот — детерминированно от seed записи из палитр,
                // отличных от палитры игрока (цветовой контраст «свой/чужой»): тот
                // же сид + тот же скин игрока всегда дают тот же вид соперника.
                leftSkinId: playerSkinId,
                rightSkinId: selectTankSkinForSeed(replay.seed, playerSkinId),
                // Сид записи — модели света сцены (#545): реплей показывает то же
                // время суток (тень, тонировка), что и живой бой того же сида.
                seed: replay.seed,
                // Погода — ТОЛЬКО у записей своей эпохи (#546/#547, формат v5). Сид один и
                // тот же, поэтому без флага снег и буря применились бы и к старым записям:
                // ветер ×4/3 или его разворот после третьего выстрела — другие траектории,
                // другой HP, на несчастливом сиде другой победитель. Реплей обязан
                // показывать записанный бой, а не сегодняшние правила поверх него.
                weather,
                wow,
                rules,
                world,
                versus,
                playback: true,
            },
        );
        // Инсеты safe-зоны записи — ДО генерации рельефа (loadImages → initPaint):
        // рельеф генерится внутри свободной зоны (#454), поэтому воспроизведение
        // обязано взять те же инсеты, иначе рельеф и счёт разойдутся с живым боем.
        // Записи до safe-зоны инсетов не имеют — рельеф во весь канвас, как и был.
        gameRef.current = game;
        if (replay.insets) game.setArenaInsets(replay.insets);
        game.loadImages();

        // Во время передачи в записи показываем именно тот прицел, который
        // увидел пилот перед отпусканием пальца. Помощь повторно не применяется.
        function preview(move: TReplayMoveV6) {
            const battle = game.simulation;
            if (!battle || move.kind !== 'fire' || move.pilot !== battle.pilot) return;
            const tank = battle.activeTank;
            const selected = tank.weapons.find((item) => weaponSlot(item) === move.slot);
            if (!selected) return;
            tank.gunpointAngle = move.angle;
            tank.power = move.power;
            game.selectCharge(selected.kind);
            game.activateMode('angle');
        }
        const driver =
            replay.version === 6
                ? replay.rulesVersion === 1
                    ? createClassicReplayDriver(replay.moves, game)
                    : createReplayDriverV6(
                          replay.moves,
                          game,
                          undefined,
                          versus ? preview : undefined,
                      )
                : new ReplayDriver(replay.moves, createReplayEngineAdapter(game));
        // Движок «в покое»: снаряд не летит, земля не осыпается, танки стоят.
        // По этому признаку и завершаем реплей, когда ходы кончились.
        const isEngineSettled = () =>
            !game.isFireMode &&
            !game.bullet &&
            !game.ground?.isFalling &&
            !game.leftTank?.dx &&
            !game.leftTank?.dy &&
            !game.rightTank?.dx &&
            !game.rightTank?.dy;
        // Пауза не засчитывается в задержку перед следующим ходом.
        let elapsed = 0;
        const timerId = window.setInterval(() => {
            if (game.isOver) {
                window.clearInterval(timerId);
                if (versus && !driver.isFinished) onInvalid?.();
                return;
            }
            if (game.isPaused) return;
            elapsed += DRIVER_TICK_INTERVAL_MS;
            driver.tick(elapsed);
            // Локальные матчи сервер не пересчитывает. Оборванная лента не
            // должна навсегда оставлять экран на ожидании команды человека.
            if (versus && (driver.rejected || (driver.isFinished && game.simulation?.ready))) {
                window.clearInterval(timerId);
                game.stop();
                onInvalid?.();
                return;
            }
            if (rules) return;
            // Ходы кончились и последний доиграл — останавливаем таймер и явно
            // помечаем конец. Иначе интервал тикал бы до анмаунта, а HUD навсегда
            // застрял бы на бейдже «Реплей», если запись не исчерпала оружие
            // (обрезанная или сторонняя ссылка).
            if (driver.isFinished && isEngineSettled()) {
                window.clearInterval(timerId);
                game.stop();
                setGameOver();
            }
        }, DRIVER_TICK_INTERVAL_MS);

        return () => {
            window.clearInterval(timerId);
            game.destroy();
            gameRef.current = null;
            resetGame();
            setBotBubble(null);
        };
        // replay приходит с сервера страницы и не меняется за время жизни маршрута
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const game = gameRef.current;
        if (game && !!game.isPaused !== paused) game.setPaused(paused);
    }, [paused]);

    // Широкий бой на узком телефоне уменьшен в несколько раз: рация стала бы
    // нечитаемой, там остаётся обычная реплика в размере экрана.
    const radio = wow && !!botBubble && botBubble.fit.scale >= MIN_RADIO_SCALE;

    return (
        <>
            {/* Небо того же сида, что у боя (#545): без него реплей показывал СЛЕДСТВИЯ
                света — тень танков и тонировку рельефа от светила, которого на экране нет.
                `reducedMotion` — облака статичны: реплей и так проигрывается по записи, а
                живой параллакс в нём только отвлекал бы от разбора выстрелов. */}
            {classicSky && (
                <SkyBackground
                    seed={replay.seed}
                    wind={replayWind}
                    reducedMotion
                    className="pointer-events-none absolute inset-0"
                />
            )}
            {/* Ввод не обрабатывается: реплей смотрят, а не играют. Бэкинг-стор
                canvas — фиксированного логического размера боя; object-contain
                вписывает его в экран, сохраняя пропорции поля (см. fixedLogicalSize). */}
            <canvas
                ref={canvasRef}
                className="game-canvas relative mx-auto block h-full w-full object-contain"
            />
            {/* Осадки — ТОЛЬКО у записей своей эпохи (v5, см. `weather` выше): иначе на
                старой записи шёл бы снег, которого в том бою не было, а «размокшие»
                воронки в рельефе оставались бы необъяснёнными. */}
            {classicSky && weather && (
                <PrecipitationLayer
                    paused={paused}
                    seed={replay.seed}
                    wind={replayWind}
                    className="pointer-events-none absolute inset-0"
                />
            )}
            {botBubble && radio && (
                // Рация выбирает место в координатах поля. Слой повторяет размер
                // и положение записи на экране, поэтому рамка не закрывает машины.
                <div
                    className="battle pointer-events-none absolute origin-top-left"
                    style={{
                        backgroundColor: 'transparent',
                        width: replay.width,
                        height: replay.height,
                        left: botBubble.fit.x,
                        top: botBubble.fit.y,
                        transform: `scale(${botBubble.fit.scale})`,
                    }}
                >
                    <ChatBubble
                        reply={botBubble.reply}
                        className="battle-reply armor-plate"
                        x={0}
                        y={0}
                        onExpire={() => setBotBubble(null)}
                    />
                </div>
            )}
            {botBubble && !radio && (
                <ChatBubble
                    reply={botBubble.reply}
                    x={botBubble.x}
                    y={botBubble.y}
                    onExpire={() => setBotBubble(null)}
                />
            )}
        </>
    );
}
