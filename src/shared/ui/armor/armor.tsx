import { clsx } from 'clsx';
import type {
    ButtonHTMLAttributes,
    ComponentProps,
    CSSProperties,
    HTMLAttributes,
    InputHTMLAttributes,
    ReactNode,
} from 'react';
import { SegmentedControl } from '../segmented-control';
import { Toggle } from '../toggle';

type TButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'accent' | 'ghost';
    size?: 'sm' | 'md' | 'icon';
    loading?: boolean;
};

/** Кнопка в материале родительской .battle-theme. Для ссылок на другие
 * страницы те же классы доступны через armorButtonClass. */
export function armorButtonClass(
    variant: TButtonProps['variant'] = 'ghost',
    size: TButtonProps['size'] = 'md',
    className?: string,
) {
    return clsx(
        'armor-button',
        variant === 'primary' ? 'armor-fire' : 'armor-key',
        variant === 'accent' && 'armor-selected',
        size !== 'md' && 'armor-' + size,
        className,
    );
}

export function ArmorButton({
    variant,
    size,
    loading,
    className,
    children,
    disabled,
    ...props
}: TButtonProps) {
    return (
        <button
            type="button"
            className={armorButtonClass(variant, size, className)}
            aria-busy={loading || undefined}
            disabled={loading || disabled}
            {...props}
        >
            {loading && <i aria-hidden className="armor-wait" />}
            {children}
        </button>
    );
}

/** Рамка сохраняется на месте, прокручивается только содержимое. */
export function ArmorWindow({
    children,
    className,
    header,
    ...props
}: HTMLAttributes<HTMLDivElement> & { header?: ReactNode }) {
    return (
        <div className={clsx('armor-plate armor-window', className)} {...props}>
            {header}
            <div className="armor-body">{children}</div>
        </div>
    );
}

export function ArmorList({
    children,
    className,
    empty,
    ...props
}: HTMLAttributes<HTMLUListElement> & { empty?: ReactNode }) {
    return (
        <ul className={clsx('armor-list', className)} {...props}>
            {empty ? <li className="armor-empty">{empty}</li> : children}
        </ul>
    );
}

export function ArmorSlider({
    className,
    value,
    min = 0,
    max = 100,
    style,
    ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'value'> & { value: number }) {
    const length = Number(max) - Number(min);
    const progress = length > 0 ? Math.min(1, Math.max(0, (value - Number(min)) / length)) : 0;
    return (
        <input
            {...props}
            type="range"
            min={min}
            max={max}
            value={value}
            style={{ ...style, '--armor-value': progress * 100 + '%' } as CSSProperties}
            className={clsx('armor-range', className)}
        />
    );
}

export function ArmorSwitch({ className, ...props }: ComponentProps<typeof Toggle>) {
    return <Toggle {...props} className={clsx('armor-switch', className)} />;
}

export function ArmorSelect<T extends string>({
    className,
    ...props
}: ComponentProps<typeof SegmentedControl<T>>) {
    return <SegmentedControl<T> {...props} className={clsx('armor-select', className)} />;
}

export function ArmorLoader({ children, className }: { children: ReactNode; className?: string }) {
    return (
        <div role="status" className={clsx('armor-loader', className)}>
            <span aria-hidden>
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
            </span>
            {children}
        </div>
    );
}
