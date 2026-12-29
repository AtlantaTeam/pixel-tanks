import { useContext, useEffect, useRef, useState } from 'react';
import { PILOTS, PilotTank, PixelHeart, SpaceCrew } from '@/features/game-engine';
import { useI18n } from '@/shared/lib/i18n';
import { otherPilot, type TVersus, type TPilot } from '@/shared/model';
import { Icon } from '@/shared/ui';
import { BATTLE_TEXT as TEXT } from './battle.messages';
import styles from './versus.module.css';

type TProps = {
    pilot: TPilot;
    versus: TVersus;
    onContinue: () => void;
    onHighFive: () => void;
};

/** Обычный клик забирает ход. Два одновременных касания удерживают
 * плашку до конца рукопожатия. Ни один указатель не переходит на арену. */
export function PassTurn({ pilot, versus, onContinue, onHighFive }: TProps) {
    const { t } = useI18n();
    const button = useRef<HTMLButtonElement>(null);
    const contacts = useRef(new Map<string | number, boolean>());
    const joined = useRef(false);
    const [pressed, setPressed] = useState(0);
    const [celebrate, setCelebrate] = useState(false);
    const team = versus.mode === 'team';
    const space = useContext(SpaceCrew);
    const right = pilot !== versus.first;
    const leftPilot = versus.first;
    const rightPilot = otherPilot(leftPilot);

    useEffect(() => {
        button.current?.focus({ preventScroll: true });
    }, []);

    useEffect(() => {
        if (!celebrate || pressed) return;
        const id = window.setTimeout(onContinue, 2100);
        return () => window.clearTimeout(id);
    }, [celebrate, pressed, onContinue]);

    function change(id: string | number, side?: boolean) {
        const pointers = contacts.current;
        if (side === undefined) pointers.delete(id);
        else pointers.set(id, side);
        let mask = 0;
        for (const value of pointers.values()) mask |= value ? 2 : 1;
        setPressed(mask);
        if (mask === 3 && !joined.current) {
            joined.current = true;
            setCelebrate(true);
            onHighFive();
        }
    }

    return (
        <button
            type="button"
            ref={button}
            className={styles.pass}
            data-testid="pass-turn"
            data-high-five={celebrate}
            data-right={right}
            data-pressed={pressed}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                change(e.pointerId, e.clientX >= window.innerWidth / 2);
            }}
            onLostPointerCapture={(e) => change(e.pointerId)}
            onPointerCancel={(e) => change(e.pointerId)}
            onPointerUp={(e) => change(e.pointerId)}
            onKeyDown={(e) => {
                if (e.code === 'KeyA' || e.code === 'KeyL') {
                    e.preventDefault();
                    if (!e.repeat) change(e.code, e.code === 'KeyL');
                } else if (e.repeat || e.key === 'Tab') e.preventDefault();
            }}
            onKeyUp={(e) => {
                if (e.code === 'KeyA' || e.code === 'KeyL') change(e.code);
            }}
            onBlur={() => {
                contacts.current.clear();
                setPressed(0);
            }}
            onClick={() => {
                if (!joined.current && !contacts.current.size) onContinue();
            }}
        >
            <span className={styles.ticket + ' armor-plate'} data-pilot={pilot}>
                <span className={styles.eyebrow}>
                    {celebrate ? (
                        t(TEXT.five)
                    ) : (
                        <>
                            <span className="hidden pointer-coarse:block">{t(TEXT.pass)}</span>
                            <span className="pointer-coarse:hidden">{t(TEXT.passTurn)}</span>
                        </>
                    )}
                </span>
                <span className={styles.lineup} aria-hidden="true">
                    <span className={styles.driver}>
                        <PilotTank
                            pilot={leftPilot}
                            mood={celebrate ? 'cheer' : right ? 'wink' : 'ready'}
                        />
                    </span>
                    {celebrate ? (
                        <PixelHeart className={styles.heart} />
                    ) : (
                        <Icon name={right ? 'arrow-r' : 'arrow-l'} size={34} />
                    )}
                    <span className={styles.driver}>
                        <PilotTank
                            pilot={rightPilot}
                            mirror
                            mood={celebrate ? 'cheer' : right ? 'ready' : 'wink'}
                        />
                    </span>
                </span>
                {celebrate ? (
                    <span className={styles.quip} role="status">
                        {team && <Icon name="skull" size={26} />}
                        {t(team ? TEXT.four : space ? TEXT.moonFriends : TEXT.friends)}
                    </span>
                ) : (
                    <strong className={styles.name}>{t(PILOTS[pilot].name)}</strong>
                )}
                <span className={styles.passText}>
                    <span className="hidden pointer-coarse:block">{t(TEXT.tap)}</span>
                    <span className="pointer-coarse:hidden">{t(TEXT.click)}</span>
                </span>
            </span>
            <span className={styles.pads} aria-hidden="true">
                <span className={styles.pad} style={{ color: PILOTS[leftPilot].color }}>
                    A
                </span>
                <span className="hidden pointer-coarse:block">{t(TEXT.secret)}</span>
                <span className="pointer-coarse:hidden">{t(TEXT.secretKeys)}</span>
                <span className={styles.pad} style={{ color: PILOTS[rightPilot].color }}>
                    L
                </span>
            </span>
        </button>
    );
}
