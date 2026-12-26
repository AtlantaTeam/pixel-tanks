import * as z from 'zod/mini';
import { MAX_HP } from '@/shared/config';
import { getI18n, type TMessage } from '@/shared/lib/i18n';
import { EWeaponKind, type TBattleEvent, type TBotLevel, type TLocale } from '@/shared/model';
import { RIVAL } from '../rival.messages';
import { EBotReplyCategory as EMood, type TBotReply } from '../t-bot-reply';

const KEY = 'pixel-tanks.rival.v1';
const MEMORY = z.strictObject({
    battles: z.int().check(z.gte(1), z.lte(1_000_000)),
    losses: z.int().check(z.gte(0), z.lte(3)),
    outcome: z.enum(['victory', 'defeat', 'draw']),
    lastPoint: z.boolean(),
    best: z.nullable(
        z.strictObject({
            weapon: z.enum(EWeaponKind),
            damage: z.int().check(z.gte(1), z.lte(MAX_HP)),
        }),
    ),
});
type TMemory = z.infer<typeof MEMORY>;

function recall() {
    try {
        const raw = window.localStorage.getItem(KEY);
        if (raw && raw.length <= 512) return MEMORY.safeParse(JSON.parse(raw)).data;
    } catch {
        // Приватное окно или испорченная запись. Начинаем с чистого листа.
    }
}

/** Один экземпляр на обычный бой. Память не входит в настройки, события
 * симуляции или запись. Правила получают только фактический уровень. */
export class Rival {
    private readonly previous = recall();
    private best: TMemory['best'] = null;
    private finished = false;
    private answered = false;
    readonly level: TBotLevel;

    constructor(private readonly preferred: TBotLevel) {
        this.level = this.previous?.losses === 3 ? (preferred === 5 ? 3 : 1) : preferred;
    }

    remember(event: TBattleEvent) {
        if (this.finished) return;
        if (
            event.type === 'damage' &&
            event.side === 'player' &&
            event.target === 'enemy' &&
            event.amount > (this.best?.damage ?? 0)
        ) {
            this.best = { weapon: event.weapon, damage: event.amount };
        }
        if (event.type !== 'end' || event.mode) return;
        this.finished = true;
        const latest = recall();
        const memory: TMemory = {
            battles: Math.min(1_000_000, (latest?.battles ?? 0) + 1),
            losses: event.outcome === 'defeat' ? ((latest?.losses ?? 0) % 3) + 1 : 0,
            outcome: event.outcome,
            lastPoint: Math.max(event.hp.enemy, event.hp.player) === 1,
            best: this.best,
        };
        try {
            window.localStorage.setItem(KEY, JSON.stringify(memory));
        } catch {
            // Отсутствие места на устройстве не мешает финалу и реплею.
        }
    }

    greeting(locale: TLocale): TBotReply | undefined {
        const last = this.previous;
        if (!last) return;
        const { battles, best, losses, outcome } = last;
        const line = (template: TMessage, category = EMood.Sarcasm): TBotReply => {
            // Голос сохраняет исходный текст, рация может сменить язык до конца фразы.
            const values = { damage: best?.damage ?? 0 };
            const message = {
                ru: getI18n('ru').t(template, values),
                en: getI18n('en').t(template, values),
            };
            return { text: message[locale], message, category, opening: true };
        };
        if (losses === 3) return line(this.level === this.preferred ? RIVAL.wind : RIVAL.loose);
        if (outcome === 'draw') return line(battles % 2 ? RIVAL.draw : RIVAL.drawAgain);
        const won = outcome === 'victory';
        if (last.lastPoint) return won ? line(RIVAL.yours, EMood.Angry) : line(RIVAL.mine);
        if (battles >= 6) {
            if (best && battles % 3 === 1) return line(RIVAL.souvenir, EMood.Happy);
            return line(
                won && battles % 2 === 0 ? RIVAL.report : battles % 2 ? RIVAL.wait : RIVAL.saved,
                EMood.Happy,
            );
        }
        if (best && battles % 2) {
            if (best.weapon === EWeaponKind.Digger) return line(RIVAL.digger);
            if (best.weapon === EWeaponKind.Cluster) return line(RIVAL.cluster, EMood.Angry);
            return line(battles === 1 ? RIVAL.dent : RIVAL.hit, EMood.Angry);
        }
        if (battles < 3) return line(won ? RIVAL.fluke : best ? RIVAL.paint : RIVAL.miss);
        return line(won ? RIVAL.annoyed : RIVAL.close, EMood.Angry);
    }

    /** Первая вмятина в новом бою. Остальные реплики остаются в штатной ротации. */
    answer(weapon: EWeaponKind, locale: TLocale): TBotReply | undefined {
        const last = this.previous;
        if (!last || this.answered) return;
        this.answered = true;
        const { battles, best } = last;
        const same = best?.weapon === weapon;
        const line = (message: TMessage, category: EMood): TBotReply => ({
            text: message[locale],
            message,
            category,
        });
        if (battles >= 6) {
            const message = same ? RIVAL.repeat : battles % 2 ? RIVAL.teach : RIVAL.good;
            return line(message, EMood.Happy);
        }
        if (same || battles >= 3) return line(same ? RIVAL.weld : RIVAL.mad, EMood.Angry);
        return line(RIVAL.lucky, EMood.Sarcasm);
    }
}
