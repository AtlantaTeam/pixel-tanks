import type { TPilot } from '@/shared/model';

type TProps = {
    pilot: TPilot;
    mirror?: boolean;
    crown?: boolean;
    mood?: 'ready' | 'wink' | 'cheer' | 'oops';
    className?: string;
};

/** Позывной на пульте, карточке передачи и флаге реванша. Цвет и силуэт
 * привязаны к пилоту, а направление — к его текущей стороне. */
export function PilotTank({
    pilot,
    mirror = false,
    crown = false,
    mood = 'ready',
    className,
}: TProps) {
    const [rim, light, paint, shade, deep] =
        pilot === 0
            ? ['#efffa1', '#b5f348', '#6bae26', '#386713', '#1b371e']
            : ['#fff6aa', '#ffd548', '#ff9b15', '#ab4c12', '#632819'];
    const ink = '#0b0a1a';
    const cheerful = mood === 'cheer';
    return (
        <svg
            viewBox="0 0 72 50"
            shapeRendering="crispEdges"
            aria-hidden="true"
            className={className}
        >
            <g transform={mirror ? 'translate(72) scale(-1 1)' : undefined}>
                <path fill={ink} d="M7 32h50v2h4v10h-4v3h-5v2H14v-2H8v-3H5V34h2z" />
                <path fill="#626580" d="M9 35h48v6h-3v3h-4v2H15v-2h-4v-3H9z" />
                <path fill="#161426" d="M10 36h46v4h-4v3H14v-3h-4z" />
                {[17, 27, 37, 47].map((x) => (
                    <g key={x} transform={'translate(' + x + ' 40)'}>
                        <path fill={ink} d="M-5-3h2v-2h6v2h2v6H3v2h-6V3h-2z" />
                        <path fill="#73788c" d="M-3-3h6v6h-6z" />
                        <path fill="#c6d1c6" d="M-3-3h6v2h-6z" />
                        <path fill={shade} d="M-1-1h2v2h-2z" />
                    </g>
                ))}
                <path fill={ink} d="M6 28h6v-3h36v2h7v3h6v7H4v-7h2z" />
                <path fill={shade} d="M8 30h43v1h6v4H6v-3h2z" />
                <path fill={paint} d="M9 30h43v3H9z" />
                <path fill={light} d="M6 32h4v-3h39v2H11v2H6zM50 32h7v2h-7z" />
                <path fill={deep} d="M15 31h9v3h-9zM27 31h2v3h-2zM31 31h2v3h-2zM35 31h2v3h-2z" />
                <path fill="#fff9c7" d="M50 31h5v2h-5z" />
                <g transform={cheerful ? 'rotate(-19 45 21)' : undefined}>
                    <path fill={ink} d="M38 17h17v-2h8v-3h7v12h-8v-1h-9v2H38z" />
                    <path fill={shade} d="M43 19h13v-2h9v4H54v2H43z" />
                    <path fill={light} d="M43 19h13v-2h9v2h-9v2H43zM64 14h4v8h-4z" />
                    <path fill={rim} d="M64 14h4v2h-4z" />
                </g>
                {pilot === 0 ? (
                    <>
                        <path
                            fill={ink}
                            d="M13 21h2v-5h4v-3h7V9h-5V4h7v4h2V5h6v5h-5v3h9v2h4v4h3v10H12v-8z"
                        />
                        <path fill={light} d="M23 6h4v2h-4zM30 7h4v2h-4z" />
                        <path fill={paint} d="M15 22h2v-5h4v-2h18v2h4v3h2v7H15z" />
                        <path fill={light} d="M15 22h2v-5h4v-2h18v2H24v2h-5v4h-4z" />
                    </>
                ) : (
                    <>
                        <path fill={ink} d="M10 17h5v-5h10V9h12v3h7v3h3v14H10z" />
                        <path fill={shade} d="M12 19h6v8h-6z" />
                        <path fill={paint} d="M17 14h25v3h3v10H17zM27 11h8v2h-8z" />
                        <path fill={light} d="M17 14h25v2H20v4h-3zM12 19h3v3h-3zM27 11h8v2h-8z" />
                        <path fill={rim} d="M18 20h4v2h-2v2h-2z" />
                    </>
                )}
                <path fill={shade} d="M15 25h30v2H15z" />
                <path fill={deep} d="M23 17h20v10H23z" />
                <path fill={ink} d="M24 18h19v8H24z" />
                {cheerful ? (
                    <path
                        fill="#fffde1"
                        d="M26 21h2v-2h3v2h2v2h-2v-2h-3v2h-2zM35 21h2v-2h3v2h2v2h-2v-2h-3v2h-2z"
                    />
                ) : (
                    <>
                        {mood === 'wink' ? (
                            <path fill={rim} d="M26 21h6v2h-6z" />
                        ) : (
                            <path fill="#fffee4" d="M26 19h6v5h-6z" />
                        )}
                        <path fill="#fffee4" d="M36 19h5v5h-5z" />
                        <path
                            fill="#111124"
                            d={
                                mood === 'oops'
                                    ? 'M27 20h2v3h-2zM36 20h2v3h-2z'
                                    : 'M30 20h2v4h-2zM39 20h2v4h-2z'
                            }
                        />
                    </>
                )}
                {crown && (
                    <g transform="translate(21 0)">
                        <path fill={ink} d="M0 1h5v3h3V2h2V0h4v2h2v2h3V1h5v7h-2v5H2V8H0z" />
                        <path fill="#ff9223" d="M3 5h17v6H3z" />
                        <path
                            fill="#ffe346"
                            d="M2 3h2v2h4v2h2V4h1V2h2v2h1v3h2V5h4V3h2v4h-2v2H4V7H2z"
                        />
                        <path fill="#fffbbc" d="M4 10h16v1H4z" />
                        <path fill="#ff436a" d="M11 7h2v2h-2z" />
                    </g>
                )}
            </g>
        </svg>
    );
}

export function PixelHeart({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 17 15"
            className={className}
            aria-hidden="true"
            shapeRendering="crispEdges"
        >
            <path
                fill="#200f28"
                d="M2 0h5v1h3V0h5v2h2v6h-2v2h-2v2h-2v2H9v1H8v-1H6v-2H4v-2H2V8H0V2h2z"
            />
            <path fill="#e32057" d="M2 3h1V1h4v2h3V1h4v2h1v4h-1v2h-2v2h-2v2H7v-2H5V9H3V7H2z" />
            <path fill="#ff6086" d="M2 3h1V1h4v2h3V1h4v4h-2v2h-2v2H7V7H4V6H2z" />
            <path fill="#fff8d8" d="M3 3h3v1H4v2H3z" />
        </svg>
    );
}
