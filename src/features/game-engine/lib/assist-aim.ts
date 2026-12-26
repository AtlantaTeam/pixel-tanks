import { POWER_MIN, POWER_MAX } from '@/shared/config';
import type { EWeaponKind } from '@/shared/model';
import type { BattleSimulation } from '../model/battle-simulation';
import { battleField } from './battle-round';
import { emptyLanding, launchDirection, traceShot } from './battle-shot';
import { distanceToArmor, shotDamage } from './weapon-rules';

const DEGREES = [0, -2, 2, -4, 4, -6, 6];
const STRENGTH = [0, -1, 1, -2, 2];

/** Небольшая поправка к жесту, без автоподбора выстрела на всём поле.
 * Первая проба — сам жест. При равном попадании он всегда выигрывает.
 * Вызов только на изменение ввода, не на каждый кадр и не при просмотре. */
export function assistAim(
    battle: BattleSimulation,
    kind: EWeaponKind,
    angle: number,
    power: number,
) {
    const field = battleField(battle.activeTank, battle.targetTank, battle.ground, battle.wind);
    const landing = emptyLanding();
    const rule = battle.rules.weapons[kind];
    let best = Infinity;
    let chosenAngle = angle;
    let chosenPower = power;
    for (const degrees of DEGREES) {
        const trial = angle + (degrees * Math.PI) / 180;
        if (Math.abs(trial) > Math.PI * 2) continue;
        const { cos, sin } = launchDirection(trial);
        for (const step of STRENGTH) {
            const strength = power + step;
            if (strength < POWER_MIN || strength > POWER_MAX) continue;
            traceShot(field, cos, sin, strength, landing);
            const { x, y, direct } = landing;
            const self = shotDamage(rule, x, y, field.scale, field.shooter, direct === 'self');
            const distance = distanceToArmor(x, y, field.target) / field.scale;
            const cost =
                distance +
                (direct === 'target' ? 0 : 20) +
                self * 20 +
                Math.abs(degrees) +
                Math.abs(step) * 3;
            if (cost < best) {
                best = cost;
                chosenAngle = trial;
                chosenPower = strength;
            }
            if (best === 0) return { angle, power };
        }
    }
    return { angle: chosenAngle, power: chosenPower };
}
