'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { activateOnTouch } from '@/shared/lib/interaction';
import { Icon } from '../icon';
import { ArmorButton, ArmorWindow } from './armor';

type TArmorDialogProps = {
    open: boolean;
    title: string;
    closeLabel: string;
    onDismiss: () => void;
    children: ReactNode;
    tools?: ReactNode;
    className?: string;
};

/** Окно поверх экрана или другой модалки. Браузер ограничивает область
 * фокуса, а клавиши из верхнего окна не доходят до горячих клавиш боя. */
export function ArmorDialog({
    open,
    title,
    closeLabel,
    onDismiss,
    children,
    tools,
    className,
}: TArmorDialogProps) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const el = ref.current;
        if (!open || !el) return;
        el.showModal();
        return () => {
            el.close();
        };
    }, [open]);
    if (!open) return null;
    return (
        <dialog
            ref={ref}
            aria-label={title}
            className={clsx('armor-dialog', className)}
            onKeyDown={(event) => event.stopPropagation()}
            onCancel={onDismiss}
            onClick={(event) => {
                if (event.target === event.currentTarget) onDismiss();
            }}
        >
            <ArmorWindow
                header={
                    <header className="armor-heading">
                        <h2 className="armor-title">{title}</h2>
                        {tools}
                        <ArmorButton
                            size="icon"
                            aria-label={closeLabel}
                            onTouchEnd={(e) => activateOnTouch(e, onDismiss)}
                            onClick={onDismiss}
                        >
                            <Icon name="close" size={20} />
                        </ArmorButton>
                    </header>
                }
            >
                {children}
            </ArmorWindow>
        </dialog>
    );
}
