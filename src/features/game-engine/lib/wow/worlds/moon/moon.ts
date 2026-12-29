import type { TWorldArt } from '../t-world-art';
import { rocket } from './rocket';
import { basalt } from './basalt';
import { orbitalLife, spaceSky } from './orbit';
import { plasma } from './plasma';
import { MOON } from './moon.messages';

export const moon: TWorldArt = {
    world: 'moon',
    stage(options) {
        return {
            sky: spaceSky(options),
            animate: orbitalLife(options),
            ...basalt(options),
        };
    },
    costume: rocket,
    armory: plasma,
    comment(mood, shot, team, locale) {
        if (team && shot % 4 === 0) return MOON.team[locale];
        const phrases = MOON[mood];
        return phrases[shot % phrases.length][locale];
    },
    closing(enemy, locale) {
        return (enemy ? MOON.enemy : MOON.player)[locale];
    },
};
