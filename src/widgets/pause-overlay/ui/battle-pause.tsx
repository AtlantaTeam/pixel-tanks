'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useI18n } from '@/shared/lib/i18n';
import { usePlayerSettings, patchPlayerSettings } from '@/shared/lib/player-settings';
import { BOT_LEVELS, type TVersus } from '@/shared/model';
import { Dialog, Icon, ArmorSwitch } from '@/shared/ui';
import { TEXT } from './battle-pause.messages';

const LEVEL_NAMES = [TEXT.rookie, TEXT.marksman, TEXT.expert];

type TBattlePauseProps = {
    versus?: TVersus;
    open: boolean;
    onResume: () => void;
    onRestart?: () => void;
    soundControls: ReactNode;
};

export function BattlePause({
    open,
    onResume,
    onRestart,
    soundControls,
    versus,
}: TBattlePauseProps) {
    const { t, locale } = useI18n();
    const level = usePlayerSettings((s) => s.botLevel);
    const calm = usePlayerSettings((s) => s.calmHud);
    return (
        <Dialog
            open={open}
            onClose={onResume}
            aria-labelledby="battle-pause-title"
            className="battle-dialog battle-pause armor-plate"
        >
            <div className="battle-modal-head">
                <h2 className="armor-title" id="battle-pause-title">
                    {t(TEXT.pause)}
                </h2>
                <button
                    type="button"
                    className="armor-key"
                    aria-label={t(TEXT.close)}
                    onClick={onResume}
                >
                    <Icon name="close" />
                </button>
            </div>
            <div className="battle-manual">
                <strong>{t(TEXT.controls)}</strong>
                <p className="pointer-coarse:hidden">{t(TEXT.desktop)}</p>
                <p className="hidden pointer-coarse:block">{t(TEXT.touch)}</p>
                {versus && (
                    <p>
                        {t(
                            !onRestart
                                ? TEXT.linked
                                : versus.mode === 'duel'
                                  ? TEXT.duel
                                  : TEXT.team,
                        )}
                    </p>
                )}
            </div>
            <div className="battle-switches">
                <strong>{t(TEXT.sound)}</strong>
                {soundControls}
                <ArmorSwitch
                    label={t(TEXT.calm)}
                    checked={calm}
                    onChange={(v) => patchPlayerSettings({ calmHud: v })}
                />
            </div>
            {!versus && (
                <div className="battle-difficulty">
                    <div>
                        <strong>{t(TEXT.level)}</strong>
                        <small>{t(TEXT.next)}</small>
                    </div>
                    <div role="group" aria-label={t(TEXT.level)}>
                        {BOT_LEVELS.map((id, i) => (
                            <button
                                key={id}
                                type="button"
                                className="armor-key"
                                data-metal="enemy"
                                aria-pressed={level === id}
                                onClick={() => patchPlayerSettings({ botLevel: id })}
                            >
                                {t(LEVEL_NAMES[i])}
                            </button>
                        ))}
                    </div>
                </div>
            )}
            <div className="battle-locales">
                <strong>{t(TEXT.language)}</strong>
                {(['ru', 'en'] as const).map((id) => (
                    <button
                        className="armor-key"
                        key={id}
                        type="button"
                        aria-pressed={id === locale}
                        onClick={() => patchPlayerSettings({ locale: id })}
                    >
                        {id.toUpperCase()}
                    </button>
                ))}
            </div>
            <button type="button" className="armor-fire" onClick={onResume}>
                {t(TEXT.resume)}
            </button>
            <div className="battle-modal-actions">
                {onRestart && (
                    <button type="button" className="armor-key" onClick={onRestart}>
                        <Icon name="replay" size={18} />
                        {t(TEXT.restart)}
                    </button>
                )}
                <Link href="/?look=wow" className="armor-key">
                    {t(TEXT.menu)}
                </Link>
                <Link href="/design-system" className="armor-key" aria-label={t(TEXT.showcase)}>
                    <Icon name="eye" size={22} />
                </Link>
            </div>
        </Dialog>
    );
}
