import type { TWorldArt } from '../t-world-art';
import { surface, stamp } from '../../pixel-art';
import { CITY } from './city.messages';
import { skyline } from './skyline';
import { roofs } from './rooftops';
import { sparks } from './short-circuit';

// Кошачьи наушники местного радиодиджея. Окошко брови открыто.
function ears() {
    const c = surface(45, 18);
    const palette = { k: '#07071c', p: '#ff359e', a: '#b14ffc', w: '#bcf5ff', d: '#542380' };
    stamp(c, palette, 6, 0, [
        '  kk                  kk',
        '  kak                kak',
        '  kapk              kpak',
        '  kappk            kppak',
        '  kapppkk        kkpppak',
        '  kaaaaaakkkkkkkkaaaaaak',
        '   kwwwwwwwwwwwwwwwwwwk',
        '   kppppppppppppppppppk',
        '  kddkkkkkkkkkkkkkkkkddk',
    ]);
    stamp(c, palette, 28, 8, [
        '  kkkkkk',
        '  kdpppk',
        ' kapwwpk',
        'kapwwppk',
        'kapwppdk',
        'kappppdk',
        'kapppdkk',
        ' kdddk',
        '  kkk',
    ]);
    return c.canvas;
}
export const city: TWorldArt = {
    world: 'city',
    stage(options) {
        return { ...skyline(options), ...roofs(options) };
    },
    costume(_colors, _skin, enemy, human) {
        return enemy && !human ? { trim: ears() } : {};
    },
    armory: sparks,
    comment(mood, shot, team, locale) {
        if (team && shot % 4 === 0) return CITY.team[locale];
        const phrases = CITY[mood];
        return phrases[shot % phrases.length][locale];
    },
    closing(enemy, locale) {
        return (enemy ? CITY.enemy : CITY.player)[locale];
    },
};
