'use client';

import type { RefObject } from 'react';
import { useI18n } from '@/shared/lib/i18n';
import { type EWeaponKind, WEAPON_KIND_ORDER, type TVersus } from '@/shared/model';
import { useHoldRepeat } from '@/shared/lib/interaction';
import { Icon } from '@/shared/ui';
import { POWER_MIN, POWER_MAX } from '@/shared/config';
import {
    useArenaInset,
    weaponSlot,
    useGameStore,
    WeaponGlyph,
    WEAPON_RULES,
    formatAngle,
    type TGameCanvasHandle,
} from '@/features/game-engine';
import { TEXT } from './battle-deck.messages';

type TMagazineProps = {
    selected: EWeaponKind;
    counts: readonly number[];
    locked?: boolean;
    onSelect: (kind: EWeaponKind) => void;
};

export function Magazine({ selected, counts, locked, onSelect }: TMagazineProps) {
    const { t } = useI18n();
    return (
        <div className="magazine" role="group" aria-label={t(TEXT.ordnance)}>
            {WEAPON_KIND_ORDER.map((kind, i) => {
                const { body } = WEAPON_RULES[kind].parts;
                const name = t(TEXT[body]);
                return (
                    <button
                        type="button"
                        className="charge"
                        data-hull={body}
                        data-weapon-kind={kind}
                        key={kind}
                        aria-pressed={kind === selected}
                        aria-label={`${name} ×${counts[i]}`}
                        data-empty={!counts[i]}
                        disabled={locked || !counts[i]}
                        onClick={() => onSelect(kind)}
                    >
                        <span className="charge-art">
                            <WeaponGlyph kind={kind} />
                        </span>
                        <span className="charge-ammo">×{counts[i]}</span>
                        <span className="charge-name">{name}</span>
                    </button>
                );
            })}
        </div>
    );
}

function Dial({
    label,
    value,
    low,
    high,
    onChange,
    disabled,
}: {
    label: 'aim' | 'power';
    value: string;
    low?: boolean;
    high?: boolean;
    disabled: boolean;
    onChange: (step: -1 | 1) => void;
}) {
    const { t } = useI18n();
    const down = useHoldRepeat(() => onChange(-1));
    const up = useHoldRepeat(() => onChange(1));
    return (
        <div className="battle-dial">
            <button
                type="button"
                aria-label={t(TEXT[`${label}Less`])}
                disabled={disabled || low}
                {...down}
            >
                −
            </button>
            <div>
                <small>{t(TEXT[label])}</small>
                <strong>{value}</strong>
            </div>
            <button
                type="button"
                aria-label={t(TEXT[`${label}More`])}
                disabled={disabled || high}
                {...up}
            >
                +
            </button>
        </div>
    );
}

export function BattleDeck({
    gameApiRef,
    risk,
    versus,
    networkLock,
}: {
    networkLock?: 'partner' | 'watching' | 'syncing';
    versus?: TVersus;
    gameApiRef: RefObject<TGameCanvasHandle | null>;
    risk: boolean;
}) {
    const { t } = useI18n();
    const ref = useArenaInset<HTMLDivElement>('bottom');
    const weapons = useGameStore((s) => s.weapons);
    const selected = useGameStore((s) => s.selectedWeapon);
    const angle = useGameStore((s) => s.angle);
    const power = useGameStore((s) => s.power);
    const moves = useGameStore((s) => s.moves);
    const turn = useGameStore((s) => s.turn);
    const phase = useGameStore((s) => s.phase);
    const pilot = useGameStore((s) => s.pilot);
    const handoff = useGameStore((s) => s.handoff);
    const human = turn === 'player' || pilot !== undefined;
    const fromRight = turn === 'enemy' && human;
    const elevation = formatAngle(angle, fromRight);
    const assisted = pilot !== undefined && versus?.assist[pilot];
    const enemyHp = useGameStore((s) => (turn === 'enemy' && human ? s.hp.player : s.hp.enemy));
    const shots = useGameStore((s) => s.shotsFired);
    const ready = useGameStore((s) => !!s.battleField);
    const locked = !ready || !human || handoff || !!networkLock || phase !== 'aiming';
    // У кластера после первого касания впереди ещё два очага. До передачи
    // хода на палубе остаётся выпущенный заряд, даже при нулевом остатке.
    const firedWeapon = useGameStore((s) => s.firedWeapon);
    const firing = human && firedWeapon !== null;
    const exhausted = ready && !weapons.length && !firing;
    const active = firing ? firedWeapon : (selected?.kind ?? WEAPON_KIND_ORDER[0]);
    const rule = WEAPON_RULES[active];
    const counts = WEAPON_KIND_ORDER.map((kind) => weapons.filter((w) => w.kind === kind).length);
    const action = !human
        ? TEXT.waiting
        : phase === 'flight'
          ? TEXT.loading
          : phase === 'resolving'
            ? TEXT.hold
            : networkLock
              ? TEXT[networkLock]
              : TEXT.fire;
    const hint = exhausted
        ? TEXT.empty
        : firing
          ? TEXT[rule.parts.body]
          : risk && !locked
            ? TEXT.risk
            : weapons.length === 1
              ? TEXT.last
              : assisted && !locked
                ? TEXT.assist
                : enemyHp <= rule.damage.direct
                  ? TEXT.kill
                  : TEXT[`${rule.parts.body}Hint`];
    return (
        <section
            ref={ref}
            data-testid="game-hud"
            onMouseDown={(e) => {
                if (e.button === 0) e.preventDefault();
            }}
            data-weapons-remaining={weapons.length}
            data-assisted={assisted}
            data-pilot={pilot}
            className="battle-deck"
            data-risk={risk && !locked}
            data-last={weapons.length === 1}
        >
            {!shots && !locked && (
                <div className="battle-invite">
                    <span className="pointer-coarse:hidden">{t(TEXT.click)}</span>
                    <span className="hidden pointer-coarse:block">{t(TEXT.swipe)}</span>
                </div>
            )}
            <div className="battle-advice" role="status">
                <strong>{t(hint)}</strong>
                {!exhausted && (
                    <>
                        <span>
                            {t(TEXT.direct)} <b>{rule.damage.direct}</b>
                        </span>
                        <span>
                            {t(TEXT.radius)}{' '}
                            <b>
                                {rule.damage.radius} {t(TEXT.meters)}
                            </b>
                        </span>
                    </>
                )}
            </div>
            <div className="battle-base armor-plate">
                <i className="armor-studs" aria-hidden="true" />
                <div className="battle-move">
                    <button
                        type="button"
                        disabled={locked || !moves}
                        onClick={() => gameApiRef.current?.moveLeft()}
                        aria-label={t(TEXT.moveLeft)}
                    >
                        <Icon name="arrow-l" />
                    </button>
                    <span>
                        <small>{t(TEXT.move)}</small>
                        <b>×{moves}</b>
                    </span>
                    <button
                        type="button"
                        disabled={locked || !moves}
                        onClick={() => gameApiRef.current?.moveRight()}
                        aria-label={t(TEXT.moveRight)}
                    >
                        <Icon name="arrow-r" />
                    </button>
                </div>
                <Magazine
                    selected={active}
                    counts={counts}
                    locked={locked}
                    onSelect={(kind) => {
                        const chosen = weapons.find((weapon) => weapon.kind === kind);
                        if (chosen)
                            gameApiRef.current?.dispatch({
                                type: 'weapon',
                                slot: weaponSlot(chosen),
                            });
                    }}
                />
                <div className="battle-tuning" role="group" aria-label={t(TEXT.measure)}>
                    <Dial
                        label="aim"
                        value={elevation + '°'}
                        disabled={locked}
                        onChange={(step) =>
                            gameApiRef.current?.dispatch({
                                type: 'aim',
                                step: fromRight ? step : step === 1 ? -1 : 1,
                            })
                        }
                    />
                    <Dial
                        label="power"
                        value={String(power)}
                        low={power <= POWER_MIN}
                        high={power >= POWER_MAX}
                        disabled={locked}
                        onChange={(step) => gameApiRef.current?.dispatch({ type: 'power', step })}
                    />
                </div>
                <button
                    type="button"
                    className="fire-control armor-fire"
                    disabled={locked || !selected}
                    aria-label={t(TEXT.trigger, { angle: elevation, power })}
                    onClick={() => gameApiRef.current?.fire()}
                >
                    <strong>{t(action)}</strong>
                    {!locked && <small className="pointer-coarse:hidden">{t(TEXT.space)}</small>}
                </button>
            </div>
        </section>
    );
}
