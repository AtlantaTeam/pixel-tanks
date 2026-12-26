import type { ReactNode } from 'react';

// Крупный план для заставок, где нет игрового холста. Никаких обращений к
// движку или стору. Доли атласа совпадают с частями обложки в HERO_ATLAS.
function Part({
    x,
    y,
    from,
    width,
    height,
}: {
    x: number;
    y: number;
    from: string;
    width: number;
    height: number;
}) {
    return (
        <svg
            x={x}
            y={y}
            width={width}
            height={height}
            viewBox={from}
            overflow="hidden"
            preserveAspectRatio="none"
        >
            <image
                href="/game/hero-parts.png"
                width="544"
                height="496"
                style={{ imageRendering: 'pixelated' }}
            />
        </svg>
    );
}

type TEmblemProps = {
    enemy?: boolean;
    className?: string;
    children?: ReactNode;
};

export function TankEmblem({ enemy, className, children }: TEmblemProps) {
    return (
        <svg viewBox="0 0 310 204" className={className} aria-hidden="true">
            <ellipse cx="153" cy="189" rx="131" ry="13" fill="#030212" opacity=".8" />
            {enemy ? (
                <>
                    <Part x={56} y={107} width={244} height={84} from="280 0 244 84" />
                    <Part x={234} y={12} width={23} height={52} from="510 88 23 52" />
                    <Part x={111} y={43} width={174} height={80} from="180 88 174 80" />
                    <g transform="rotate(13 127 89)">
                        <Part x={42} y={70} width={88} height={40} from="360 136 88 40" />
                    </g>
                </>
            ) : (
                <>
                    <Part x={4} y={108} width={276} height={84} from="0 0 276 84" />
                    <Part x={69} y={9} width={23} height={52} from="484 88 23 52" />
                    <g transform="rotate(-13 192 88)">
                        <Part x={186} y={69} width={120} height={40} from="360 88 120 40" />
                    </g>
                    <Part x={28} y={43} width={174} height={80} from="0 88 174 80" />
                </>
            )}
            {children}
        </svg>
    );
}
