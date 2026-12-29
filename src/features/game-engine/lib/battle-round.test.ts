// @vitest-environment node
import { expect, it } from 'vitest';
import { BattleSimulation } from '../model/battle-simulation';
import { EWeaponKind, type TBattleEvent } from '@/shared/model';
import { BattleEvents } from '../model/battle-events';
import { battleArsenal } from '../model/battle-rules';

it('три очага кластера дают один результат без повторного урона той же цели', () => {
    const events: TBattleEvent[] = [];
    const battle = new BattleSimulation(
        {
            seed: 3,
            width: 390,
            height: 844,
            insets: { top: 168, bottom: 208 },
            mode: 'standard',
            botLevel: 1,
        },
        new BattleEvents((e) => events.push(e)),
    );
    const slot = battleArsenal(battle.rules).indexOf(EWeaponKind.Cluster);
    battle.player.gunpointX = battle.enemy.pose!.x - 19;
    battle.player.gunpointY = battle.enemy.pose!.y;
    expect(battle.play({ kind: 'fire', slot, angle: 0, power: 2 })).toBe(true);
    for (let i = 0; battle.bullet && i < 1000; i++) battle.step();
    expect(battle.bullet).toBeUndefined();
    const result = battle.lastResult;
    expect(result).toMatchObject({
        shot: 1,
        side: 'player',
        direct: true,
        weapon: EWeaponKind.Cluster,
    });
    expect(events.filter((e) => e.type === 'explosion')).toHaveLength(3);
    expect(events.filter((e) => e.type === 'damage' && e.target === 'enemy')).toHaveLength(1);
    expect(battle.events.hp).toEqual(result?.hp);
    expect(battle.events.hits).toBe(1);
});
