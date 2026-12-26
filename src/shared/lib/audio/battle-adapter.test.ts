import { EWeaponKind } from '@/shared/model';
import { battleMusic } from './battle-adapter';
import { MusicSet } from './music-set';
import { HOME } from './music';

it('принимает миллисекунды и завершает полёт, даже если снаряд вылетел за поле', () => {
    const set = new MusicSet();
    const send = vi.spyOn(set, 'event');
    const shot = {
        type: 'shot' as const,
        flightMs: 870,
        side: 'player' as const,
        weapon: EWeaponKind.Heavy,
        shotId: 9,
    };
    battleMusic(shot, set);
    expect(send).toHaveBeenLastCalledWith({
        type: 'shot',
        seconds: 0.87,
        weapon: EWeaponKind.Heavy,
    });
    battleMusic({ type: 'flight', phase: 'end' }, set);
    expect(send).toHaveBeenLastCalledWith({ type: 'land' });
});

it('озвучивает добивание один раз, оставляет итог позднему end и сбрасывает состояние к реваншу', () => {
    const set = new MusicSet();
    const crown = vi.spyOn(set.world, 'knockout');
    const finish = vi.spyOn(set.world, 'finish');
    set.locate({ ...HOME, place: 'battle' });
    battleMusic({ type: 'knockout', outcome: 'victory' }, set);
    expect(set.panel.getState().scene.outcome).toBe('victory');
    expect(finish).not.toHaveBeenCalled();
    battleMusic({ type: 'knockout', outcome: 'victory' }, set);
    battleMusic({ type: 'end', outcome: 'victory' }, set);
    expect(crown).toHaveBeenCalledOnce();
    expect(crown).toHaveBeenCalledWith('player');
    expect(finish).toHaveBeenCalledOnce();
    set.locate({ ...HOME, place: 'battle' });
    battleMusic({ type: 'knockout', outcome: 'defeat' }, set);
    expect(crown).toHaveBeenLastCalledWith('enemy');
    expect(set.panel.getState().scene.outcome).toBe('defeat');
});

it('в дуэли правый пилот тоже празднует победу и звучит справа, а следующий бой снова одиночный', () => {
    const set = new MusicSet();
    const crown = vi.spyOn(set.world, 'knockout');
    const move = vi.spyOn(set.world, 'move');
    set.locate({ ...HOME, place: 'battle' });
    battleMusic({ type: 'turn', side: 'enemy', pilot: 0 }, set);
    battleMusic({ type: 'move', side: 'enemy', delta: -150 }, set);
    expect(move).toHaveBeenCalledWith(-150, undefined, 0.5);
    battleMusic({ type: 'knockout', outcome: 'defeat' }, set);
    battleMusic({ type: 'end', outcome: 'defeat', mode: 'duel', winner: 'enemy' }, set);
    expect(crown).toHaveBeenCalledWith('enemy');
    expect(set.panel.getState().scene.outcome).toBe('victory');
    set.locate({ ...HOME, place: 'battle' });
    battleMusic({ type: 'end', outcome: 'defeat' }, set);
    expect(set.panel.getState().scene.outcome).toBe('defeat');
});

it('игнорирует пристрелку бота и вторичные очаги, слышит отмену прицела', () => {
    const set = new MusicSet();
    const send = vi.spyOn(set, 'event');
    battleMusic({ type: 'aim', active: true, side: 'enemy' }, set);
    battleMusic({ type: 'move' }, set);
    battleMusic({ type: 'explosion', weapon: EWeaponKind.Cluster, focus: 2 }, set);
    expect(send).not.toHaveBeenCalled();
    battleMusic({ type: 'explosion', weapon: EWeaponKind.Cluster, focus: 0 }, set);
    expect(send).toHaveBeenLastCalledWith({ type: 'impact', weapon: EWeaponKind.Cluster });
    battleMusic({ type: 'aim', active: false, side: 'player' }, set);
    expect(send).toHaveBeenLastCalledWith({ type: 'cancel' });
});

it('смотрит на hpAfter только своего танка, знает паузу и исход', () => {
    const set = new MusicSet();
    set.locate({ ...HOME, place: 'battle' });
    battleMusic({ type: 'damage', target: 'enemy', hpAfter: 1 }, set);
    expect(set.panel.getState().scene.low).toBe(false);
    battleMusic({ type: 'damage', target: 'player', hpAfter: 30 }, set);
    expect(set.panel.getState().scene.low).toBe(true);
    battleMusic({ type: 'pause', paused: true }, set);
    expect(set.panel.getState().paused).toBe(true);
    battleMusic({ type: 'end', outcome: 'draw' }, set);
    expect(set.panel.getState().scene.outcome).toBe('draw');
});

it('отправляет выстрел с длительностью и панорамой в канал эффектов даже без музыкального трека', () => {
    const session = new MusicSet();
    session.panel.setState({ settings: { ...session.panel.getState().settings, musicOn: false } });
    const shot = vi.spyOn(session.world, 'shot');
    const impact = vi.spyOn(session.world, 'impact');
    battleMusic(
        { type: 'shot', weapon: EWeaponKind.Cluster, x: 180, width: 720, flightMs: 940 },
        session,
    );
    battleMusic(
        { type: 'explosion', weapon: EWeaponKind.Cluster, x: 540, width: 720, focus: 1 },
        session,
    );
    expect(shot).toHaveBeenCalledWith(EWeaponKind.Cluster, 0.94, -0.5);
    expect(impact).toHaveBeenCalledWith(EWeaponKind.Cluster, 0.5, 1);
});
