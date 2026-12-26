import type { TTankSkinId } from '@/entities/tank-skins';
export type { MenuScene } from './menu-scene';

export async function mountMenuScene(host: HTMLElement, id: TTankSkinId, signal: AbortSignal) {
    const { MenuScene } = await import('./menu-scene');
    if (signal.aborted) return;
    return MenuScene.mount(host, id, signal);
}
