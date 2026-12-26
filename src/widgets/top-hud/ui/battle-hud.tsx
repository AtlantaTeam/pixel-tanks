'use client';

import { pauseOnTouch } from '../lib/pause-on-touch';

import { useEffect, useState, type ReactNode } from 'react';
import { Icon, LanguageSwitch } from '@/shared/ui';
import { useI18n } from '@/shared/lib/i18n';
import { SoundPrompt, useMuteState, useSoundButton } from '@/shared/lib/audio';
import { otherPilot, type TPilot, type TVersus } from '@/shared/model';
import {
    MAX_HP,
    PILOTS,
    PilotTank,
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
    compactValue = false,
    pilot,
    team,
}: {
    hp: number;
    enemy?: boolean;
    active?: boolean;
    compactValue?: boolean;
    pilot?: TPilot;
    team?: boolean;
}) {
    const { t } = useI18n();
    const critical = hp <= MAX_HP * 0.3;
    const name = t(
        team
            ? TEXT.team
            : pilot !== undefined
              ? PILOTS[pilot].name
              : enemy
                ? TEXT.enemy
                : TEXT.player,
    );
    return (
        <div
            className="armor-gauge armor-plate"
            data-metal={enemy ? 'enemy' : 'player'}
            data-active={active}
            data-pilot={pilot}
            data-critical={critical}
        >
            <span className="gauge-badge">
                {pilot === undefined ? (
                    <Icon name={enemy ? 'skull' : 'star'} size={34} />
                ) : (
                    <PilotTank pilot={pilot} mirror={enemy} mood={active ? 'ready' : 'wink'} />
                )}
            </span>
            <div className="gauge-info">
                <div className="gauge-label">
                    <strong>{name}</strong>
                    <span className={compactValue ? 'text-hud' : undefined}>
                        {hp}
                        {!compactValue && <small> / {MAX_HP}</small>}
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

export function BattleHud({
    onPause,
    music,
    versus,
}: {
    onPause: () => void;
    music?: ReactNode;
    versus?: TVersus;
}) {
    const { t } = useI18n();
    const { enabled, press } = useSoundButton();
    const { isMuted } = useMuteState();
    const bar = useArenaInset<HTMLDivElement>('top');
    const hp = useGameStore((s) => s.hp);
    const turn = useGameStore((s) => s.turn);
    const firing = useGameStore((s) => s.firedWeapon !== null);
    const over = useGameStore((s) => s.isGameOver);
    const shots = useGameStore((s) => s.shotsFired);
    const wind = useGameStore((s) => s.wind);
    const shift = useGameStore((s) => s.windShiftNonce);
    const hit = useGameStore((s) => s.lastHit);
    const pilot = useGameStore((s) => s.pilot);
    const right = turn === 'enemy';
    const duel = versus?.mode === 'duel';
    const leftPilot = duel ? versus.first : pilot;
    const rightPilot = duel ? otherPilot(versus.first) : undefined;
    const end = hp.player === 0 || hp.enemy === 0 ? deriveOutcome(hp.player, hp.enemy) : undefined;
    const label = end
        ? duel && end !== 'draw'
            ? TEXT.victory
            : TEXT[end]
        : firing
          ? TEXT.inFlight
          : pilot !== undefined
            ? PILOTS[pilot].name
            : right
              ? TEXT.opponent
              : TEXT.acting;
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
            <header
                className="battle-hud"
                data-knockout={duel && end === 'defeat' ? 'victory' : end}
                ref={bar}
                data-testid="battle-hud"
            >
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
                <ArmorGauge
                    hp={hp.player}
                    active={!right}
                    pilot={leftPilot}
                    team={versus?.mode === 'team'}
                />
                <div
                    className="turn-crest armor-plate"
                    data-metal={right ? 'enemy' : 'player'}
                    data-pilot={pilot}
                >
                    <div className="turn-label" role="status">
                        <small>
                            {t(TEXT.round)}{' '}
                            {String(shots + (right || firing || over ? 0 : 1)).padStart(2, '0')}
                        </small>
                        <strong>{t(label)}</strong>
                    </div>
                    <AirGauge key={shift} wind={wind} shift={shift} />
                </div>
                {music && <div className="hud-music armor-plate">{music}</div>}
                {music && !isMuted && !shots && !over && (
                    <SoundPrompt className="battle-sound-note" />
                )}
                <ArmorGauge hp={hp.enemy} active={right} enemy pilot={rightPilot} />
                <LanguageSwitch />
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
