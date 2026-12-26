import { MAX_HP } from '@/shared/config';
import type { EWeaponKind } from '@/shared/model';
import { musicSet, type MusicSet } from './music-set';

// Только используемые поля. После сведения веток вход совместим с TBattleEventSink,
// адаптер не зависит от формата реплея, боевых координат или расчёта урона.
type TSignal =
    | { type: 'turn'; side: 'player' | 'enemy' }
    | { type: 'aim'; side: 'player' | 'enemy'; active: boolean }
    | { type: 'shot'; flightMs: number }
    | { type: 'flight'; phase: 'start' | 'end' }
    | { type: 'explosion'; weapon: EWeaponKind; focus: number }
    | { type: 'damage'; target: 'player' | 'enemy'; hpAfter: number }
    | { type: 'end'; outcome: 'victory' | 'defeat' | 'draw' }
    | { type: 'pause'; paused: boolean }
    | { type: 'move' | 'drone' | 'cover' };

export type TMusicEventSink = (event: TSignal) => void;

export function battleMusic(event: TSignal, set: MusicSet = musicSet) {
    switch (event.type) {
        case 'turn':
            return set.event({ type: event.side === 'enemy' ? 'bot' : 'aim' });
        case 'aim':
            if (event.side === 'player') set.event({ type: event.active ? 'aim' : 'cancel' });
            return;
        case 'shot':
            return set.event({ type: 'shot', seconds: event.flightMs / 1000 });
        case 'flight':
            if (event.phase === 'end') set.event({ type: 'land' });
            return;
        case 'explosion':
            // Голос кластера уже содержит три атаки на первом очаге.
            if (event.focus === 0) set.event({ type: 'impact', weapon: event.weapon });
            return;
        case 'damage':
            if (event.target === 'player' && event.hpAfter > 0)
                set.event({ type: 'health', low: event.hpAfter <= MAX_HP * 0.3 });
            return;
        case 'end':
            return set.event({ type: event.outcome });
        case 'pause':
            return set.pause(event.paused);
        case 'drone':
        case 'cover':
            return set.event({ type: event.type });
    }
}
