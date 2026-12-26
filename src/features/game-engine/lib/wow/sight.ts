import type { TShotResult } from '../battle-round';
import type { ArenaView } from './arena-view';
import { FIELD } from './field.messages';
import type { EWeaponKind, TBotLevel, TLocale } from '@/shared/model';
import type { Tank } from '../tank';
import type { Ground } from '../ground';
import { battleField } from '../battle-round';
import { launchDirection, emptyLanding, traceShot } from '../battle-shot';
import { shotDamage, WEAPON_RULES } from '../weapon-rules';
import { BODIES } from './weapon-art';

const DOTS = [4, 7];
const SOLID: number[] = [];

/** Короткая дуга показывает начало реального полёта. Значок на её конце —
 * способ раскрытия заряда. Полную точку удара выдаёт только пробный выстрел. */
export class Sight {
    private readonly path = new Float32Array(2 * 64);
    private readonly landing = emptyLanding();
    private lastAngle = NaN;
    private lastPower = 0;
    private lastX = NaN;
    private lastY = NaN;
    private lastWind = NaN;
    private kind?: EWeaponKind;
    private danger = false;
    private visible = 0;
    private previous?: TShotResult;
    private correction = '';

    remember(result: TShotResult, scale: number, locale: TLocale) {
        if (result.side !== 'player') return;
        this.previous = result.dealt || result.self ? undefined : result;
        if (!this.previous) return;
        const dy = Math.round((result.targetY - result.y) / scale);
        const horizontal = Math.abs(result.offset) >= Math.abs(dy);
        const direction = horizontal ? (result.targetX > result.x ? '→' : '←') : dy > 0 ? '↓' : '↑';
        const distance = Math.abs(horizontal ? result.offset : dy);
        this.correction = direction + ' ' + distance + ' ' + FIELD.meter[locale];
    }

    drawCorrection(ctx: CanvasRenderingContext2D, view: ArenaView, tank: Tank, enemy: Tank) {
        const last = this.previous;
        if (!last) return;
        const left = (40 - view.x) / view.scale;
        const right = (tank.innerWidth - 40 - view.x) / view.scale;
        const x = Math.min(right, Math.max(left, last.x));
        let y = last.y - 15;
        if (Math.abs(tank.gunpointX - x) < tank.tankWidth + 40)
            y = Math.min(y, tank.gunpointY - 55 * tank.scale - 18);
        if (Math.abs(enemy.gunpointX - x) < enemy.tankWidth + 40)
            y = Math.min(y, enemy.gunpointY - 30 * enemy.scale - 11);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1 / view.scale, 1 / view.scale);
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#090912';
        ctx.strokeText(this.correction, 0, 0);
        ctx.fillStyle = '#c9ff55';
        ctx.fillText(this.correction, 0, 0);
        ctx.restore();
    }

    invalidate() {
        this.lastAngle = NaN;
    }

    draw(
        ctx: CanvasRenderingContext2D,
        tank: Tank,
        target: Tank,
        ground: Ground,
        wind: number,
        kind: EWeaponKind,
        level: TBotLevel,
        onRisk?: (danger: boolean) => void,
    ) {
        const rule = WEAPON_RULES[kind];
        const body = BODIES[rule.parts.body];
        const { gunpointX: x, gunpointY: y, gunpointAngle: angle, power, scale } = tank;
        if (
            this.lastAngle !== angle ||
            power !== this.lastPower ||
            this.kind !== kind ||
            x !== this.lastX ||
            y !== this.lastY ||
            wind !== this.lastWind
        ) {
            this.lastAngle = angle;
            this.lastPower = power;
            this.kind = kind;
            this.lastX = x;
            this.lastY = y;
            this.lastWind = wind;
            const field = battleField(tank, target, ground, wind);
            const vector = launchDirection(angle);
            traceShot(field, vector.cos, vector.sin, power, this.landing, this.path);
            const hit = this.landing;
            const risk =
                shotDamage(rule, hit.x, hit.y, scale, field.shooter, hit.direct === 'self') > 0;
            if (risk !== this.danger) {
                this.danger = risk;
                onRisk?.(risk);
            }
            const fraction = level === 1 ? 0.6 : level === 3 ? 0.46 : 0.36;
            this.visible = Math.min(64, hit.ticks, Math.max(6, Math.floor(fraction * hit.ticks)));
        }
        const color = this.danger ? '#ff6352' : body.color;
        const end = (this.visible - 1) * 2;
        if (end < 0) return;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let i = 0; i <= end; i += 2) ctx.lineTo(this.path[i], this.path[i + 1]);
        ctx.lineCap = 'round';
        ctx.setLineDash(DOTS);
        ctx.strokeStyle = '#090b14';
        ctx.lineWidth = 3.5;
        ctx.globalAlpha = 0.52;
        ctx.stroke();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.globalAlpha = 0.94;
        ctx.stroke();
        ctx.setLineDash(SOLID);
        ctx.translate(this.path[end], this.path[end + 1]);
        const r = Math.max(5.5, 6 * scale);
        ctx.fillStyle = '#14141dd9';
        ctx.beginPath();
        if (body.marker === 'down') {
            ctx.moveTo(-r, -r * 0.29);
            ctx.lineTo(0, r);
            ctx.lineTo(r, -r * 0.29);
            ctx.moveTo(0, -r * 1.35);
            ctx.lineTo(0, r);
        } else if (body.marker === 'spread') {
            for (let i = -1; i <= 1; i++) {
                const px = i * r * 1.42;
                const py = Math.abs(i) * r * 0.48;
                ctx.moveTo(px + r * 0.48, py);
                ctx.arc(px, py, r * 0.48, 0, Math.PI * 2);
            }
        } else {
            const size = r * (body.marker === 'circle' ? 2 : 1);
            ctx.arc(0, 0, size, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.stroke();
        if (body.marker === 'circle' || body.marker === 'dot') {
            ctx.fillStyle = color;
            ctx.fillRect(-1.5, -1.5, 3, 3);
        }
        ctx.restore();
    }
}
