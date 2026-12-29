import { battleMusic, musicSet } from '@/shared/lib/audio';
import { EWeaponKind } from '@/shared/model';
import { BattleEvents } from '../model/battle-events';
import { BattleSimulation } from '../model/battle-simulation';
import { useGameStore } from '../model/game.store';
import { bindBattleMusic, duelMusic } from './battle-music';
import { pickSkyPreset } from './sky-preset';

afterEach(() => {
    vi.restoreAllMocks();
    useGameStore.getState().resetGame();
    musicSet.panel.setState(musicSet.panel.getInitialState(), true);
});

it('правая сторона дуэли управляет прицелом и слышит победу ровно один раз', () => {
    const leave = bindBattleMusic('42', true, true, 'moon');
    expect(musicSet.panel.getState().scene).toMatchObject({ world: 'moon' });
    const event = vi.spyOn(musicSet, 'event');
    const source = new BattleEvents(duelMusic);
    source.turn('enemy', 0, 1);
    source.fire({
        side: 'enemy',
        pilot: 1,
        slot: 0,
        angle: -2.3,
        power: 9,
        x: 240,
        y: 310,
        weapon: EWeaponKind.HighExplosive,
        flightMs: 480,
    });
    source.damage('player', 100, 'direct', { x: 120, y: 310 });
    source.end('duel');
    source.end('duel');
    expect(event.mock.calls.map(([signal]) => signal.type)).toEqual(['aim', 'shot', 'victory']);
    leave();
});

it('берёт небо с карты и не озвучивает повторные проекции тех же событий в HUD', () => {
    const event = vi.spyOn(musicSet, 'event');
    const leave = bindBattleMusic(42, true);
    const store = useGameStore.getState();
    store.startGame();
    expect(musicSet.panel.getState().scene).toMatchObject({
        sky: pickSkyPreset(42).id,
        classic: false,
    });
    const source = new BattleEvents(battleMusic);
    source.turn('player', 0);
    store.setAngle(-0.7);
    source.turn('enemy', -0.1);
    store.setTurn('enemy');
    store.applyDamage('player', 77);
    store.applyDamage('enemy', 100);
    expect(event.mock.calls.map(([e]) => e.type)).toEqual(['aim', 'bot']);
    leave();
    expect(musicSet.world.active).toBe(false);
});

it('даёт ровно один звук выстрела и музыкальный акцент на три очага, длительность совпадает с полётом', () => {
    const play = vi.spyOn(musicSet.world, 'shot');
    const hit = vi.spyOn(musicSet.world, 'impact');
    const move = vi.spyOn(musicSet.world, 'move');
    const event = vi.spyOn(musicSet, 'event');
    const leave = bindBattleMusic('42', true);
    const battle = new BattleSimulation(
        {
            seed: '42',
            width: 390,
            height: 844,
            insets: { top: 112, bottom: 208 },
            mode: 'standard',
            botLevel: 1,
        },
        new BattleEvents(battleMusic),
    );
    expect(battle.play({ kind: 'move', delta: 150 })).toBe(true);
    for (let i = 0; i < 200 && !battle.ready; i++) battle.step();
    expect(move).toHaveBeenCalledOnce();
    expect(battle.play({ kind: 'fire', slot: 2, angle: -Math.PI / 4, power: 7 })).toBe(true);
    let ticks = 0;
    while (battle.stage === 'flight' && ticks++ < 1200) battle.step();
    expect(play).toHaveBeenCalledOnce();
    expect(play).toHaveBeenCalledWith(
        EWeaponKind.Cluster,
        expect.closeTo(ticks * 0.015, 10),
        expect.any(Number),
    );
    for (let i = 0; i < 400 && battle.bullet; i++) battle.step();
    expect(hit.mock.calls.map((call) => call[2])).toEqual([0, 1, 2]);
    expect(event.mock.calls.filter(([e]) => e.type === 'impact')).toHaveLength(1);
    leave();
});

it('плеер старой записи без погоды не получает дождь и звуки мира', () => {
    const leave = bindBattleMusic('3', false, false);
    expect(musicSet.panel.getState().scene).toMatchObject({ classic: true, weather: undefined });
    expect(musicSet.world.active).toBe(false);
    leave();
});
