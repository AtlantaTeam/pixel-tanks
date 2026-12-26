'use client';

import { pauseOnTouch } from '../lib/pause-on-touch';

import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from '@/shared/ui';
import { useI18n } from '@/shared/lib/i18n';
import { useSoundButton } from '@/shared/lib/audio';
import {
    MAX_HP,
    deriveOutcome,
    useArenaInset,
    useGameStore,
    windMagnitude,
} from '@/features/game-engine';
import { TEXT } from './battle-hud.messages';

export function ArmorGauge({
    hp,
    enemy = false,
    active = false,
}: {
    hp: number;
    enemy?: boolean;
    active?: boolean;
}) {
    const { t } = useI18n();
    const critical = hp <= MAX_HP * 0.3;
    const name = t(enemy ? TEXT.enemy : TEXT.player);
    return (
        <div
            className="armor-gauge armor-plate"
            data-metal={enemy ? 'enemy' : 'player'}
            data-active={active}
            data-critical={critical}
        >
            <span className="gauge-badge">
                <Icon name={enemy ? 'skull' : 'star'} size={34} />
            </span>
            <div className="gauge-info">
                <div className="gauge-label">
                    <strong>{name}</strong>
                    <span>
                        {hp}
                        <small> / {MAX_HP}</small>
                    </span>
                </div>
                <div
                    className="gauge-track"
                    role="meter"
                    aria-valuenow={hp}
                    aria-valuemax={MAX_HP}
                    aria-valuemin={0}
                    aria-label={name + ' · ' + t(critical ? TEXT.danger : TEXT.armor)}
                >
                    <div className="gauge-ticks" style={{ transform: `scaleX(${hp / MAX_HP})` }} />
                </div>
            </div>
            <span className="gauge-bolt" />
        </div>
    );
}

export function AirGauge({ wind, shift = 0 }: { wind: number; shift?: number }) {
    const { t } = useI18n();
    const [seen, setSeen] = useState(0);
    useEffect(() => {
        if (!shift) return;
        const id = window.setTimeout(() => setSeen(shift), 2400);
        return () => window.clearTimeout(id);
    }, [shift]);
    const magnitude = windMagnitude(wind);
    const changed = shift > seen;
    const direction = wind < 0 ? 'left' : 'right';
    return (
        <div className="air-gauge" data-changed={changed} aria-live="polite">
            <Icon name="wind" size={16} aria-hidden="true" />
            <span>{t(changed ? TEXT.shift : magnitude ? TEXT.wind : TEXT.calm)}</span>
            {magnitude > 0 && (
                <span className="air-arrow" aria-label={t(TEXT[direction])}>
                    <span className="flex" aria-hidden="true">
                        {Array.from({ length: magnitude }, (_, index) => (
                            <Icon key={index} name={wind < 0 ? 'arrow-l' : 'arrow-r'} size={12} />
                        ))}
                    </span>
                    <b>{magnitude}</b>
                </span>
            )}
        </div>
    );
}

export function BattleHud({ onPause, music }: { onPause: () => void; music?: ReactNode }) {
    const { t } = useI18n();
    const { enabled, press } = useSoundButton();
    const bar = useArenaInset<HTMLDivElement>('top');
    const hp = useGameStore((s) => s.hp);
    const turn = useGameStore((s) => s.turn);
    const firing = useGameStore((s) => s.firedWeapon !== null);
    const over = useGameStore((s) => s.isGameOver);
    const shots = useGameStore((s) => s.shotsFired);
    const wind = useGameStore((s) => s.wind);
    const shift = useGameStore((s) => s.windShiftNonce);
    const hit = useGameStore((s) => s.lastHit);
    const bot = turn === 'enemy';
    const end = hp.player === 0 || hp.enemy === 0 ? deriveOutcome(hp.player, hp.enemy) : undefined;
    const label = end ? TEXT[end] : firing ? TEXT.inFlight : bot ? TEXT.opponent : TEXT.acting;
    return (
        <>
            {hit && (
                <i
                    key={hit.nonce}
                    className="battle-hit"
                    data-metal={hit.target}
                    aria-hidden="true"
                />
            )}
            <header className="battle-hud" data-knockout={end} ref={bar} data-testid="battle-hud">
                <button
                    type="button"
                    className="armor-key mute-key"
                    data-audio-start={!enabled || undefined}
                    aria-pressed={enabled}
                    aria-label={t(enabled ? TEXT.mute : TEXT.unmute)}
                    title={t(enabled ? TEXT.mute : TEXT.unmute)}
                    onClick={press}
                >
                    <Icon name={enabled ? 'sound' : 'mute'} size={24} />
                </button>
                <ArmorGauge hp={hp.player} active={!bot} />
                <div className="turn-crest armor-plate" data-metal={bot ? 'enemy' : 'player'}>
                    <div className="turn-label" role="status">
                        <small>
                            {t(TEXT.round)}{' '}
                            {String(shots + (bot || firing || over ? 0 : 1)).padStart(2, '0')}
                        </small>
                        <strong>{t(label)}</strong>
                    </div>
                    <AirGauge key={shift} wind={wind} shift={shift} />
                </div>
                {music && <div className="hud-music armor-plate">{music}</div>}
                <ArmorGauge hp={hp.enemy} active={bot} enemy />
                <button
                    type="button"
                    className="armor-key pause-key"
                    aria-label={t(TEXT.pause)}
                    onTouchEnd={(e) => pauseOnTouch(e, onPause)}
                    onClick={onPause}
                >
                    <Icon name="pause" size={24} />
                </button>
            </header>
        </>
    );
}
