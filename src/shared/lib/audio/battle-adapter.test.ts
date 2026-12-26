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
        side: 'player',
        weapon: EWeaponKind.Heavy,
        shotId: 9,
    };
    battleMusic(shot, set);
    expect(send).toHaveBeenLastCalledWith({ type: 'shot', seconds: 0.87 });
    battleMusic({ type: 'flight', phase: 'end' }, set);
    expect(send).toHaveBeenLastCalledWith({ type: 'land' });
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
