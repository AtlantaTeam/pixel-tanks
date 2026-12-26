import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TBattleEvent } from '@/shared/model';
import { createSeededRandom } from '@/shared/lib/random';
import { battleRules, dealBattleWeapons } from '../model/battle-rules';
import { GamePlay } from './game-play';
import { Knockout, KNOCKOUT_MS } from './wow/knockout';

/** Бой на едином расчёте, где соперник уже выбит последним выстрелом. */
function knockedOut({ reduced = false, scene = true } = {}) {
    const rules = battleRules(1);
    const events: TBattleEvent['type'][] = [];
    const game = new GamePlay(
        { current: null },
        dealBattleWeapons(rules),
        {
            onBattleEvent: (event) => events.push(event.type),
            onMovesChange: vi.fn(),
            onBotReply: vi.fn(),
            onTankHit: vi.fn(),
            onPowerChange: vi.fn(),
            onGameOverCheck: vi.fn(),
        },
        createSeededRandom(42),
        createSeededRandom(0),
        { seed: 42, rules, fixedLogicalSize: { width: 390, height: 844 } },
    );
    game.initPaint();
    const battle = game.simulation!;
    const finish = new Knockout(reduced);
    const at = performance.now();
    finish.begin(
        {
            side: 'player',
            weapon: battle.player.weapons[0].kind,
            shot: 1,
            x: 300,
            y: 400,
            targetX: 300,
            targetY: 400,
            dealt: 100,
            self: 0,
            direct: true,
            bounces: 0,
            last: false,
            long: false,
            hp: { player: 100, enemy: 0 },
            offset: 0,
        },
        at,
    );
    const presentScene = vi.fn();
    Object.assign(game, {
        ctx: {},
        presentScene,
        ...(scene && {
            scene: { finish, wind: { advance: () => true }, shots: { active: () => false } },
        }),
    });
    if (!scene) game.fullRedraw = vi.fn();
    events.length = 0;
    battle.stage = 'over';
    battle.events.end();
    game.animate();
    return { game, events, presentScene };
}

describe('итог боя ждёт финал сцены', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('открывает итог один раз и только после вылета башни', () => {
        const { game, events, presentScene } = knockedOut();
        expect(game.isOver).toBe(true);
        vi.advanceTimersByTime(KNOCKOUT_MS - 400);
        expect(presentScene).toHaveBeenCalled();
        expect(events).not.toContain('end');
        vi.advanceTimersByTime(6000);
        expect(events.filter((type) => type === 'end')).toHaveLength(1);
    });

    it('при спокойном движении отдаёт итог сразу', () => {
        expect(knockedOut({ reduced: true }).events).toEqual(['end']);
    });

    it('без новой сцены отдаёт итог сразу', () => {
        expect(knockedOut({ scene: false }).events).toEqual(['end']);
    });

    it('после ухода из боя запоздалый итог не приходит', () => {
        const { game, events } = knockedOut();
        vi.advanceTimersByTime(300);
        game.destroy();
        vi.advanceTimersByTime(6000);
        expect(events).not.toContain('end');
    });
});
