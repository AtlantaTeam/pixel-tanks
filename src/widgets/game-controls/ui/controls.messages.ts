import type { TDictionary } from '@/shared/lib/i18n';
import { EWeaponKind, WEAPON_LABELS } from '@/shared/model';

export const CONTROL_TEXT = {
    pause: { ru: 'Открыть паузу', en: 'Open pause menu' },
    heavy: { ru: 'Мощный', en: 'Heavy' },
    sound: { ru: 'нажми — играет музыка', en: 'Tap to turn on music' },
    silent: {
        ru: 'на iPhone проверь бесшумный переключатель сбоку',
        en: 'On iPhone, check Silent Mode',
    },
    left: { ru: 'Сдвинуть влево', en: 'Move left' },
    right: { ru: 'Сдвинуть вправо', en: 'Move right' },
    empty: { ru: 'нет снарядов', en: 'out of ammo' },
    wait: { ru: 'жди хода', en: 'stand by' },
    repeat: { ru: 'повторить {angle}° · {power}', en: 'repeat {angle}° · {power}' },
    fire: { ru: 'Огонь', en: 'Fire' },
    fireAim: { ru: 'Огонь: угол {angle}°, сила {power}', en: 'Fire at {angle}°, power {power}' },
    gesture: {
        ru: 'Тяни по арене — отпусти, чтобы выстрелить',
        en: 'Drag anywhere on the field. Release to fire.',
    },
    lower: { ru: 'Уменьшить угол', en: 'Aim lower' },
    raise: { ru: 'Увеличить угол', en: 'Aim higher' },
    less: { ru: 'Уменьшить силу', en: 'Reduce power' },
    more: { ru: 'Увеличить силу', en: 'Increase power' },
    cancel: { ru: 'Отменить прицеливание', en: 'Cancel aim' },
    angleKeys: { ru: '← → угол', en: '← → aim' },
    powerKeys: { ru: '↑ ↓ сила', en: '↑ ↓ power' },
    moveKeys: { ru: 'Ctrl + ← → манёвр', en: 'Ctrl + ← → move' },
    fireKeys: { ru: 'Space выстрел', en: 'Space fire' },
    cancelKeys: { ru: 'Backspace отмена', en: 'Backspace cancel' },
    windLeft: { ru: 'Буря сменила ветер — теперь влево ←', en: 'Storm! Wind now blows left ←' },
    windRight: { ru: 'Буря сменила ветер — теперь вправо →', en: 'Storm! Wind now blows right →' },
    emptyHint: {
        ru: 'Патроны кончились — остался только манёвр. Ход перейдёт сопернику.',
        en: 'Out of ammo. You can still move before the enemy takes a turn.',
    },
} satisfies TDictionary;

export const WEAPON_TEXT = {
    [EWeaponKind.HighExplosive]: { ru: WEAPON_LABELS[EWeaponKind.HighExplosive], en: 'Explosive' },
    [EWeaponKind.Heavy]: { ru: WEAPON_LABELS[EWeaponKind.Heavy], en: 'Heavy' },
    [EWeaponKind.Cluster]: { ru: WEAPON_LABELS[EWeaponKind.Cluster], en: 'Cluster' },
    [EWeaponKind.Digger]: { ru: WEAPON_LABELS[EWeaponKind.Digger], en: 'Digger' },
} satisfies TDictionary;
