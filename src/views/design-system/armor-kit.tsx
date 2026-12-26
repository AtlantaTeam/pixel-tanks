import { useState } from 'react';
import Link from 'next/link';
import { useI18n } from '@/shared/lib/i18n';
import {
    ArmorButton,
    ArmorDialog,
    ArmorWindow,
    ArmorSwitch,
    ArmorSlider,
    ArmorSelect,
    ArmorList,
    ArmorLoader,
    Icon,
    armorButtonClass,
} from '@/shared/ui';
import { PILOTS, PilotTank, type TSkyPresetId } from '@/features/game-engine';
import { TEXT, KIT } from './armor-showcase.messages';
import styles from './armor-kit.module.css';

export function ArmorKit() {
    const { t } = useI18n();
    const [sky, setSky] = useState<TSkyPresetId>('night');
    const [enemy, setEnemy] = useState(false);
    const [open, setOpen] = useState(false);
    const [gain, setGain] = useState(65);
    const [on, setOn] = useState(true);
    const [channel, setChannel] = useState('team');
    const [pilot, setPilot] = useState(0);
    const [pressed, setPressed] = useState(false);
    return (
        <section id="armor-kit" data-sky={sky} className={'battle-theme ' + styles.kit}>
            <div className={styles.wrap} data-metal={enemy ? 'enemy' : 'player'}>
                <div className={styles.top}>
                    <Link href="/" className={armorButtonClass('ghost', 'sm')}>
                        <Icon name="arrow-l" size={16} />
                        {t(KIT.home)}
                    </Link>
                    <a className={armorButtonClass('ghost', 'sm')} href="#inventory">
                        {t(KIT.inventory)}
                        <Icon name="arrow-d" size={16} />
                    </a>
                </div>
                <h2 className="armor-title">{t(KIT.title)}</h2>
                <div className={styles.top}>
                    <ArmorSelect
                        label={t(TEXT.surface)}
                        value={sky}
                        onChange={setSky}
                        options={(['day', 'sunset', 'night'] as const).map((value) => ({
                            value,
                            label: t(TEXT[value]),
                        }))}
                    />
                    <ArmorButton aria-pressed={enemy} onClick={() => setEnemy(!enemy)}>
                        <Icon name={enemy ? 'skull' : 'star'} />
                        {t(KIT.switch)}
                    </ArmorButton>
                </div>
                <div className={styles.grid}>
                    <div>
                        <h3>ArmorWindow · ArmorDialog</h3>
                        <ArmorWindow
                            header={
                                <header className="armor-heading">
                                    <Icon name="settings" />
                                    <h3 className="armor-title">{t(KIT.panel)}</h3>
                                </header>
                            }
                        >
                            <span className={styles.tag}>ArmorSelect</span>
                            <ArmorSelect
                                label={t(KIT.status)}
                                value={channel}
                                onChange={setChannel}
                                options={(['all', 'team', 'private'] as const).map((value) => ({
                                    value,
                                    label: t(KIT[value]),
                                }))}
                            />
                            <h4>ArmorSwitch</h4>
                            <ArmorSwitch label={t(KIT.active)} checked={on} onChange={setOn} />
                            <ArmorSwitch
                                label={t(KIT.unavailable)}
                                checked={false}
                                onChange={() => {}}
                                disabled
                            />
                            <h4>ArmorSlider</h4>
                            <label>
                                {t(KIT.gain)} <b>{gain}%</b>
                                <ArmorSlider
                                    value={gain}
                                    onChange={(e) => setGain(e.currentTarget.valueAsNumber)}
                                />
                            </label>
                            <ArmorSlider value={35} aria-label={t(KIT.disabled)} disabled />
                            <ArmorButton variant="primary" onClick={() => setOpen(true)}>
                                {t(KIT.examples)}
                            </ArmorButton>
                        </ArmorWindow>
                    </div>
                    <div>
                        <h3>ArmorButton</h3>
                        <div className={styles.row}>
                            <ArmorButton
                                onClick={() => setPressed(!pressed)}
                                aria-pressed={pressed}
                            >
                                {t(KIT.normal)}
                            </ArmorButton>
                            <ArmorButton size="sm" onClick={() => setOpen(true)}>
                                {t(KIT.small)}
                            </ArmorButton>
                            <ArmorButton variant="accent" onClick={() => setEnemy(!enemy)}>
                                {t(KIT.activeButton)}
                            </ArmorButton>
                            <ArmorButton
                                size="icon"
                                aria-label={t(KIT.examples)}
                                onClick={() => setOpen(true)}
                            >
                                <Icon name="play" />
                            </ArmorButton>
                            <ArmorButton disabled>{t(KIT.disabled)}</ArmorButton>
                            <ArmorButton loading>{t(KIT.busy)}</ArmorButton>
                            <ArmorButton variant="primary" disabled>
                                {t(KIT.disabled)}
                            </ArmorButton>
                        </div>
                        <h3>ArmorList</h3>
                        <ArmorList>
                            {([0, 1] as const).map((n) => (
                                <li key={n}>
                                    <PilotTank
                                        pilot={n}
                                        mood={pilot === n ? 'cheer' : 'ready'}
                                        className={styles.face}
                                    />
                                    <ArmorButton
                                        size="sm"
                                        onClick={() => setPilot(n)}
                                        aria-pressed={pilot === n}
                                    >
                                        {t(PILOTS[n].name)}
                                    </ArmorButton>
                                    <span>{t(pilot === n ? KIT.ready : KIT.muted)}</span>
                                </li>
                            ))}
                            <li className={styles.alert}>
                                <Icon name="warning" />
                                {t(KIT.offline)}
                            </li>
                        </ArmorList>
                        <ArmorList empty={t(KIT.empty)} />
                        <h3>ArmorLoader</h3>
                        <ArmorLoader>{t(KIT.waiting)}</ArmorLoader>
                    </div>
                </div>
                <ArmorDialog
                    open={open}
                    title={t(KIT.try)}
                    closeLabel={t(KIT.close)}
                    onDismiss={() => setOpen(false)}
                >
                    <div className={styles.demo}>
                        <PilotTank
                            pilot={pilot === 1 ? 1 : 0}
                            mood="cheer"
                            className={styles.face}
                        />
                        <strong>{t(KIT.success)}</strong>
                        <ArmorButton variant="primary" onClick={() => setOpen(false)}>
                            {t(KIT.confirm)}
                        </ArmorButton>
                    </div>
                </ArmorDialog>
            </div>
        </section>
    );
}
