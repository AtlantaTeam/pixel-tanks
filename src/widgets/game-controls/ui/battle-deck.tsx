'use client';

import type { RefObject } from 'react';
import { useI18n } from '@/shared/lib/i18n';
import { type EWeaponKind, WEAPON_KIND_ORDER } from '@/shared/model';
import { Icon } from '@/shared/ui';
import { POWER_MIN, POWER_MAX } from '@/shared/config';
import {
    useArenaInset,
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
    label: string;
    value: string;
    low?: boolean;
    high?: boolean;
    disabled: boolean;
    onChange: (step: number) => void;
}) {
    const { t } = useI18n();
    return (
        <div className="battle-dial">
            <button
                type="button"
                aria-label={t(TEXT.left) + ' ' + label}
                disabled={disabled || low}
                onClick={() => onChange(-1)}
            >
                −
            </button>
            <div>
                <small>{label}</small>
                <strong>{value}</strong>
            </div>
            <button
                type="button"
                aria-label={t(TEXT.right) + ' ' + label}
                disabled={disabled || high}
                onClick={() => onChange(1)}
            >
                +
            </button>
        </div>
    );
}

export function BattleDeck({
    gameApiRef,
    risk,
}: {
    gameApiRef: RefObject<TGameCanvasHandle | null>;
    risk: boolean;
}) {
    const { t } = useI18n();
    const ref = useArenaInset<HTMLDivElement>('bottom');
    const weapons = useGameStore((s) => s.weapons);
    const selected = useGameStore((s) => s.selectedWeapon);
    const select = useGameStore((s) => s.selectWeapon);
    const angle = useGameStore((s) => s.angle);
    const power = useGameStore((s) => s.power);
    const changeAngle = useGameStore((s) => s.increaseAngle);
    const changePower = useGameStore((s) => s.increasePower);
    const moves = useGameStore((s) => s.moves);
    const turn = useGameStore((s) => s.turn);
    const phase = useGameStore((s) => s.phase);
    const enemyHp = useGameStore((s) => s.hp.enemy);
    const shots = useGameStore((s) => s.shotsFired);
    const ready = useGameStore((s) => !!s.battleField);
    const locked = !ready || turn !== 'player' || phase !== 'aiming';
    const exhausted = ready && !weapons.length && phase !== 'flight';
    const lastAction = useGameStore((s) => s.replayMoves.at(-1));
    const firing = turn === 'player' && phase === 'flight' && lastAction?.kind === 'fire';
    const active = firing
        ? WEAPON_KIND_ORDER[lastAction.weaponId ?? 0]
        : (selected?.kind ?? WEAPON_KIND_ORDER[0]);
    const rule = WEAPON_RULES[active];
    const counts = WEAPON_KIND_ORDER.map((kind) => weapons.filter((w) => w.kind === kind).length);
    const action =
        turn === 'enemy'
            ? TEXT.waiting
            : phase === 'flight'
              ? TEXT.loading
              : phase === 'resolving'
                ? TEXT.hold
                : TEXT.fire;
    const hint = exhausted
        ? TEXT.empty
        : firing
          ? TEXT[rule.parts.body]
          : risk && !locked
            ? TEXT.risk
            : weapons.length === 1
              ? TEXT.last
              : enemyHp <= rule.damage.direct
                ? TEXT.kill
                : TEXT[`${rule.parts.body}Hint`];
    return (
        <section
            ref={ref}
            data-testid="game-hud"
            data-weapons-remaining={weapons.length}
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
                        if (chosen) select(chosen);
                    }}
                />
                <div className="battle-tuning" role="group" aria-label={t(TEXT.measure)}>
                    <Dial
                        label={t(TEXT.aim)}
                        value={formatAngle(angle) + '°'}
                        disabled={locked}
                        onChange={(step) => changeAngle((-step * Math.PI) / 180)}
                    />
                    <Dial
                        label={t(TEXT.power)}
                        value={String(power)}
                        low={power <= POWER_MIN}
                        high={power >= POWER_MAX}
                        disabled={locked}
                        onChange={changePower}
                    />
                </div>
                <button
                    type="button"
                    className="fire-control armor-fire"
                    disabled={locked || !selected}
                    aria-label={t(TEXT.trigger, { angle: formatAngle(angle), power })}
                    onClick={() => gameApiRef.current?.fire()}
                >
                    <strong>{t(action)}</strong>
                    {!locked && <small className="pointer-coarse:hidden">{t(TEXT.space)}</small>}
                </button>
            </div>
        </section>
    );
}
