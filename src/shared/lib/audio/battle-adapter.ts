import { MAX_HP } from '@/shared/config';
import { EWeaponKind } from '@/shared/model';
import { musicSet, type MusicSet } from './music-set';

// Только используемые поля. После сведения веток вход совместим с TBattleEventSink,
// адаптер не зависит от формата реплея, боевых координат или расчёта урона.
type TSignal =
    | { type: 'turn'; side: 'player' | 'enemy'; wind?: number }
    | { type: 'aim'; side: 'player' | 'enemy'; active: boolean }
    | { type: 'shot'; flightMs: number; weapon?: EWeaponKind; x?: number; width?: number }
    | { type: 'flight'; phase: 'start' | 'end' }
    | { type: 'explosion'; weapon: EWeaponKind; focus: number; x?: number; width?: number }
    | { type: 'damage'; target: 'player' | 'enemy'; hpAfter: number }
    | { type: 'end'; outcome: 'victory' | 'defeat' | 'draw' }
    | { type: 'pause'; paused: boolean }
    | { type: 'wind'; wind: number }
    | { type: 'water'; proximity: number }
    | { type: 'settle'; slope: number; pan: number }
    | { type: 'reply'; mood: 'happy' | 'angry' | 'sarcasm'; text: string }
    | { type: 'move'; delta?: number; slope?: number }
    | { type: 'drone'; stage?: 'buzz' | 'dive' | 'down' }
    | { type: 'cover'; stage?: 'build' | 'crack' | 'collapse' };

function panorama({ x, width }: { x?: number; width?: number }, fallback: number) {
    return x !== undefined && width ? (x * 2) / width - 1 : fallback;
}

export type TMusicEventSink = (event: TSignal) => void;

export function battleMusic(event: TSignal, set: MusicSet = musicSet) {
    switch (event.type) {
        case 'wind':
            return set.world.setWind(event.wind);
        case 'water':
            return set.world.setWater(event.proximity);
        case 'move':
            if (event.delta !== undefined) set.world.move(event.delta, event.slope);
            return;
        case 'settle':
            return set.world.creak(event.slope, event.pan);
        case 'reply':
            return set.world.reply(event.mood, event.text);
        case 'turn':
            if (event.wind !== undefined) set.world.setWind(event.wind);
            return set.event({ type: event.side === 'enemy' ? 'bot' : 'aim' });
        case 'aim':
            if (event.side === 'player') set.event({ type: event.active ? 'aim' : 'cancel' });
            return;
        case 'shot': {
            if (!Number.isFinite(event.flightMs) || event.flightMs < 0) return;
            const seconds = event.flightMs / 1000;
            set.world.shot(
                event.weapon ?? EWeaponKind.HighExplosive,
                seconds,
                panorama(event, -0.5),
            );
            return set.event({ type: 'shot', seconds });
        }
        case 'flight':
            if (event.phase === 'end') {
                set.world.land();
                set.event({ type: 'land' });
            }
            return;
        case 'explosion':
            set.world.impact(event.weapon, panorama(event, 0), event.focus);
            // Музыкальный акцент один на весь кластер.
            if (event.focus === 0) set.event({ type: 'impact', weapon: event.weapon });
            return;
        case 'damage':
            if (event.target === 'player' && event.hpAfter > 0)
                set.event({ type: 'health', low: event.hpAfter <= MAX_HP * 0.3 });
            return;
        case 'end':
            set.world.finish();
            return set.event({ type: event.outcome });
        case 'pause':
            return set.pause(event.paused);
        case 'drone':
            if (event.stage) return set.world.drone(event.stage);
            return set.event({ type: 'drone' });
        case 'cover':
            if (event.stage) return set.world.cover(event.stage);
            return set.event({ type: 'cover' });
    }
}
