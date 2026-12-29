import { MAX_HP } from '@/shared/config';
import { EWeaponKind, type TBattleOutcome, type TSide } from '@/shared/model';
import { musicSet, type MusicSet } from './music-set';

// Только используемые поля. В дуэли пилот может сидеть с любой стороны.
type TTurn = { side: TSide; pilot?: 0 | 1 };
type TSignal =
    | ({ type: 'turn'; wind?: number } & TTurn)
    | ({ type: 'aim'; active: boolean } & TTurn)
    | {
          type: 'shot';
          flightMs: number;
          weapon?: EWeaponKind;
          x?: number;
          width?: number;
          side?: TSide;
      }
    | { type: 'flight'; phase: 'start' | 'end' }
    | { type: 'explosion'; weapon: EWeaponKind; focus: number; x?: number; width?: number }
    | { type: 'damage'; target: TSide; hpAfter: number }
    | {
          type: 'knockout' | 'end';
          outcome: TBattleOutcome;
          mode?: 'duel' | 'team';
          winner?: TSide | null;
      }
    | { type: 'pause'; paused: boolean }
    | { type: 'wind'; wind: number }
    | { type: 'water'; proximity: number }
    | { type: 'settle'; slope: number; pan: number }
    | { type: 'reply'; mood: 'happy' | 'angry' | 'sarcasm'; text: string }
    | { type: 'move'; delta?: number; slope?: number; side?: TSide }
    | { type: 'drone'; stage?: 'buzz' | 'dive' | 'down' }
    | { type: 'cover'; stage?: 'build' | 'crack' | 'collapse' };

function panorama({ x, width }: { x?: number; width?: number }, fallback: number) {
    return x !== undefined && width ? (x * 2) / width - 1 : fallback;
}

function position(side?: TSide) {
    return side === 'enemy' ? 0.5 : -0.5;
}

export type TMusicEventSink = (event: TSignal) => void;

export function battleMusic(event: TSignal, set: MusicSet = musicSet) {
    switch (event.type) {
        case 'wind':
            return set.world.setWind(event.wind);
        case 'water':
            return set.world.setWater(event.proximity);
        case 'move':
            if (event.delta !== undefined)
                set.world.move(event.delta, event.slope, position(event.side));
            return;
        case 'settle':
            return set.world.creak(event.slope, event.pan);
        case 'reply':
            return set.world.reply(event.mood, event.text);
        case 'turn':
            if (event.wind !== undefined) set.world.setWind(event.wind);
            return set.turn(event.side, event.pilot);
        case 'aim':
            if (event.pilot !== undefined || event.side === 'player')
                set.event({ type: event.active ? 'aim' : 'cancel' });
            return;
        case 'shot': {
            if (!Number.isFinite(event.flightMs) || event.flightMs < 0) return;
            const seconds = event.flightMs / 1000;
            const weapon = event.weapon ?? EWeaponKind.HighExplosive;
            set.world.shot(weapon, seconds, panorama(event, position(event.side)));
            return set.event({ type: 'shot', seconds, weapon });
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
            if ((set.duel || event.target === 'player') && event.hpAfter > 0)
                set.event({ type: 'health', low: event.hpAfter <= MAX_HP * 0.3 });
            return;
        case 'knockout':
        case 'end':
            return set.finale(event.type, event.outcome, event.mode, event.winner);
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
