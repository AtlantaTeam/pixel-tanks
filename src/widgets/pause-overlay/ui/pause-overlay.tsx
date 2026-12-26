'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ThemeScope } from '@/shared/lib/theme';
import type { TBotLevel, TPlayerSettings, TPlayerSettingsPatch } from '@/shared/model';
import { DEFAULT_PLAYER_SETTINGS, patchPlayerSettings } from '@/shared/lib/player-settings';
import { useI18n, getI18n } from '@/shared/lib/i18n';
import { PAUSE_TEXT as TEXT } from './pause.messages';
import {
    Button,
    buttonClasses,
    Dialog,
    Icon,
    LanguageSwitch,
    SegmentedControl,
    Toggle,
    type TSegmentedControlOption,
} from '@/shared/ui';

export type TPauseLanguage = 'RU' | 'EN' | 'auto';
export type TPauseDifficulty = 'rookie' | 'shooter' | 'terminator';

const LEVELS: Record<TPauseDifficulty, TBotLevel> = { rookie: 1, shooter: 3, terminator: 5 };

type TPauseOverlayProps = {
    open: boolean;
    onResume: () => void;
    onRestart: () => void;
    onExitToMenu?: () => void;
    settings?: TPlayerSettings;
    soundControls?: ReactNode;
    /** Проброс `Dialog.variant` (по умолчанию `'modal'`) — витрина показывает оверлей
     *  статичным срезом `'static'`, не перехватывая страницу под собой. */
    dialogVariant?: 'modal' | 'static';
};

/** Подпись секции настроек — единый стиль на все заголовки оверлея (Звук,
 *  Отображение, Язык, Сложность), чтобы при правке стиля один не отстал. */
function SectionLabel({ id, children }: { id?: string; children: ReactNode }) {
    return (
        <p id={id} className="font-ui text-label text-text-muted uppercase tracking-[0.14em]">
            {children}
        </p>
    );
}

/** Горизонтальный разделитель между секциями настроек. */
function Divider() {
    return <div className="h-0.5 bg-border" />;
}

/** В игре меняем общие настройки, у изолированного примера на витрине свой снимок. */
export function PauseOverlay({
    open,
    onResume,
    onRestart,
    onExitToMenu,
    soundControls,
    settings,
    dialogVariant = 'modal',
}: TPauseOverlayProps) {
    const [preview, setPreview] = useState<TPlayerSettings>({
        ...DEFAULT_PLAYER_SETTINGS,
        locale: 'ru',
        botLevel: 3,
    });
    const { soundOn, musicOn, fxOn, calmHud: calm, locale, botLevel } = settings ?? preview;
    const i18n = useI18n();
    const { t } = settings ? i18n : getI18n(locale === 'en' ? 'en' : 'ru');
    function patch(update: TPlayerSettingsPatch) {
        if (settings) patchPlayerSettings(update);
        else setPreview((old) => ({ ...old, ...update }));
    }
    const language: TPauseLanguage = locale === 'auto' ? 'auto' : locale === 'ru' ? 'RU' : 'EN';
    const difficulty: TPauseDifficulty =
        botLevel === 5 ? 'terminator' : botLevel === 3 ? 'shooter' : 'rookie';
    const languages: TSegmentedControlOption<TPauseLanguage>[] = [
        { value: 'auto', label: t(TEXT.auto) },
        { value: 'RU', label: 'RU' },
        { value: 'EN', label: 'EN' },
    ];
    const levels: TSegmentedControlOption<TPauseDifficulty>[] = [
        { value: 'rookie', label: t(TEXT.rookie) },
        { value: 'shooter', label: t(TEXT.shooter) },
        { value: 'terminator', label: t(TEXT.terminator) },
    ];

    return (
        <ThemeScope intensity={calm ? 'calm' : 'normal'} className="contents">
            <Dialog
                open={open}
                onClose={onResume}
                variant={dialogVariant}
                className="p-0! text-left"
                aria-labelledby="pause-overlay-title"
            >
                <div className="flex items-center justify-between border-b-[length:var(--border-w)] border-border px-5 py-4">
                    <h2
                        id="pause-overlay-title"
                        className="font-display text-h2 text-text uppercase [text-shadow:var(--glow)]"
                    >
                        {t(TEXT.title)}
                    </h2>
                    {settings && <LanguageSwitch variant="classic" className="ml-auto mr-2" />}
                    <button
                        type="button"
                        aria-label={t(TEXT.close)}
                        onClick={onResume}
                        className="flex size-11 cursor-pointer items-center justify-center border-[length:var(--border-w)] border-border-strong text-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                    >
                        <Icon name="close" size={16} />
                    </button>
                </div>

                <div className="flex flex-col gap-3 px-4 py-4">
                    <div className="flex flex-col gap-2.5">
                        <SectionLabel>{t(TEXT.sound)}</SectionLabel>
                        {soundControls ?? (
                            <>
                                <Toggle
                                    label={t(TEXT.master)}
                                    checked={soundOn}
                                    onChange={(soundOn) => patch({ soundOn })}
                                />
                                <div className="flex flex-col gap-2.5 border-l-[length:var(--border-w)] border-border pl-3.5">
                                    <Toggle
                                        label={t(TEXT.music)}
                                        sublabel={t(TEXT.background)}
                                        checked={musicOn}
                                        disabled={!soundOn}
                                        onChange={(musicOn) => patch({ musicOn })}
                                    />
                                    <Toggle
                                        label={t(TEXT.fx)}
                                        sublabel={t(TEXT.shots)}
                                        checked={fxOn}
                                        disabled={!soundOn}
                                        onChange={(fxOn) => patch({ fxOn })}
                                    />
                                </div>
                            </>
                        )}
                    </div>

                    <Divider />

                    <div className="flex flex-col gap-2.5">
                        <SectionLabel>{t(TEXT.display)}</SectionLabel>
                        <Toggle
                            label={t(TEXT.calm)}
                            sublabel={t(TEXT.calmHint)}
                            checked={calm}
                            onChange={(calmHud) => patch({ calmHud })}
                        />
                    </div>

                    <Divider />

                    <div className="flex flex-col gap-2">
                        <SectionLabel id="pause-language-label">{t(TEXT.language)}</SectionLabel>
                        <SegmentedControl
                            label={t(TEXT.language)}
                            labelledBy="pause-language-label"
                            options={languages}
                            value={language}
                            onChange={(value) =>
                                patch({
                                    locale:
                                        value === 'auto' ? 'auto' : value === 'RU' ? 'ru' : 'en',
                                })
                            }
                        />
                    </div>

                    <div className="flex flex-col gap-2">
                        <SectionLabel id="pause-difficulty-label">
                            {t(TEXT.difficulty)}
                        </SectionLabel>
                        <SegmentedControl
                            label={t(TEXT.difficulty)}
                            labelledBy="pause-difficulty-label"
                            className="[&>button]:px-1 [&>button]:text-[11px] [&>button]:tracking-normal"
                            options={levels}
                            value={difficulty}
                            onChange={(value) => patch({ botLevel: LEVELS[value] })}
                        />
                        {settings && (
                            <p className="font-ui text-xs text-text-muted">{t(TEXT.next)}</p>
                        )}
                    </div>
                </div>

                {/* `m-0`, а не `mx-0` (ревью #554): кнопкам панели нужен нулевой отступ
                    со всех сторон — ритм колонки держит `gap-2.5`, а базовый `m-1`
                    кнопки добавлял к нему ещё 4px сверху и снизу. Боковая утилита
                    вдобавок не сливалась с `m-1` (tailwind-merge считает `m` и `mx`
                    разными группами), и исход решал порядок правил в сгенерированном
                    CSS — ровно тот механизм, который #554 признал ненадёжным. */}
                <div className="flex flex-col gap-2.5 px-5 pb-5">
                    <Button onClick={onResume} className="m-0 w-full">
                        {t(TEXT.resume)}
                    </Button>
                    <div className="flex gap-2.5">
                        <Button variant="ghost" onClick={onRestart} className="m-0 flex-1">
                            {t(TEXT.restart)}
                        </Button>
                        {onExitToMenu ? (
                            <Button variant="ghost" onClick={onExitToMenu} className="m-0 flex-1">
                                {t(TEXT.exit)}
                            </Button>
                        ) : (
                            <Link href="/" className={buttonClasses('ghost', 'md', 'm-0 flex-1')}>
                                {t(TEXT.exit)}
                            </Link>
                        )}
                    </div>
                    {/* Ссылка на витрину компонентов: раньше плавающая иконка
                        поверх арены перекрывала верхний HUD (handoff «Что делать
                        в кодовой базе» — «перенести в паузу»). Здесь она никому
                        не мешает и доступна тем же жестом «пауза», что и раньше
                        мьют/настройки. */}
                    <Link
                        href="/design-system"
                        className={buttonClasses('ghost', 'sm', 'm-0 w-full gap-2')}
                    >
                        <Icon name="eye" size={14} />
                        {t(TEXT.showcase)}
                    </Link>
                </div>
            </Dialog>
        </ThemeScope>
    );
}
