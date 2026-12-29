import { expect, it } from 'vitest';
import { BattlePose } from './battle-pose';
import { insideArmor } from './battle-shot';
import { distanceToArmor } from './weapon-rules';

it('считает контакт с кромкой и расстояние до угла прямоугольника без Canvas', () => {
    const pose = new BattlePose(1);
    pose.settle(new Array(150).fill(50), 40, 100);
    expect(pose.armor.bottom).toBe(50);
    expect(insideArmor(40, 20, pose.armor)).toBe(true);
    expect(insideArmor(100, 50, pose.armor)).toBe(true);
    expect(distanceToArmor(103, 54, pose.armor)).toBe(5);
});

it.each([-1, 1])('поворачивает корпус и точку попадания вместе на склоне %d', (slope) => {
    const pose = new BattlePose(1);
    pose.settle(
        Array.from({ length: 200 }, (_, x) => 200 + x * slope),
        40,
        450,
    );
    expect(Math.sign(pose.b)).toBe(-slope);
    const x = 70;
    const y = pose.armor.bottom - 15;
    expect(
        insideArmor(pose.a * x + pose.c * y + pose.e, pose.b * x + pose.d * y + pose.f, pose.armor),
    ).toBe(true);
    expect(
        insideArmor(
            pose.a * (x + 32) + pose.c * y + pose.e,
            pose.b * (x + 32) + pose.d * y + pose.f,
            pose.armor,
        ),
    ).toBe(false);
});
