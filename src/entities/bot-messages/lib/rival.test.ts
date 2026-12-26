import { afterEach, expect, it, vi } from 'vitest';
import { EWeaponKind, type TBattleEvent } from '@/shared/model';
import { RIVAL } from '../rival.messages';
import { Rival } from './rival';

const loss = { type: 'end', outcome: 'defeat', hp: { player: 0, enemy: 30 } } as const;
const hit: TBattleEvent = {
    type: 'damage',
    side: 'player',
    target: 'enemy',
    weapon: EWeaponKind.Digger,
    amount: 49,
    hpAfter: 51,
    hit: 'direct',
    shotId: 1,
    slot: 3,
    x: 8,
    y: 1,
};

afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
});

it('сохраняет лучший удар игрока только в финале и вспоминает на текущем языке', () => {
    const first = new Rival(5);
    expect(first.greeting('ru')).toBeUndefined();
    first.remember(hit);
    first.remember({ ...hit, side: 'enemy', amount: 50, weapon: EWeaponKind.Heavy });
    first.remember({ ...hit, amount: 8, weapon: EWeaponKind.Cluster });
    first.remember({ type: 'knockout', outcome: 'defeat' });
    expect(new Rival(5).greeting('en')).toBeUndefined();
    first.remember(loss);
    const next = new Rival(5);
    expect(next.greeting('en')?.text).toBe(RIVAL.digger.en);
    expect(next.greeting('ru')?.text).toBe(RIVAL.digger.ru);
    expect(next.answer(EWeaponKind.Digger, 'ru')).toBeDefined();
    expect(next.answer(EWeaponKind.Digger, 'ru')).toBeUndefined();
});

it('один бой форы после трёх поражений, повтор финала, уход и смена языка не тратят её', () => {
    for (let i = 0; i < 3; i++) {
        const battle = new Rival(5);
        expect(battle.level).toBe(5);
        battle.remember(loss);
        battle.remember(loss);
    }
    expect(new Rival(3).level).toBe(1);
    expect(new Rival(1).level).toBe(1);
    const bonus = new Rival(5);
    expect(bonus.level).toBe(3);
    bonus.greeting('en');
    expect(new Rival(5).level).toBe(3);
    bonus.remember(loss);
    expect(new Rival(5).level).toBe(5);
});

it.each(['draw', 'victory'] as const)('исход %s прерывает серию поражений', (outcome) => {
    new Rival(3).remember(loss);
    new Rival(3).remember(loss);
    new Rival(3).remember({
        type: 'end',
        outcome,
        hp: { player: 1, enemy: outcome === 'draw' ? 1 : 0 },
    });
    new Rival(3).remember(loss);
    expect(new Rival(3).level).toBe(3);
});

it('неверная запись и запрет хранения не ломают бой и не дают фору', () => {
    const storage = window.localStorage;
    storage.setItem('pixel-tanks.rival.v1', '{"losses":3}');
    expect(new Rival(5).level).toBe(5);
    storage.setItem('pixel-tanks.rival.v1', '{');
    expect(new Rival(5).greeting('en')).toBeUndefined();
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
        throw new Error('закрыто');
    });
    expect(() => new Rival(5).remember(loss)).not.toThrow();
});
