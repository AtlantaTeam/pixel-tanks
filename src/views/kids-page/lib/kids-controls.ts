import { attachGestureGuard } from '@/features/game-engine';
import type { TogetherGame } from '../model/together-game';

export const HOLD_MS = 3000;
const CORNER = 68;
const SLOP = 18;

export function attachKidsControls(
    canvas: HTMLCanvasElement,
    tap: (x: number, y: number, id?: number) => void,
    openMenu: () => void,
    guides?: Pick<TogetherGame, 'move' | 'release' | 'cancel'>,
    menuButton?: HTMLButtonElement | null,
) {
    const detachGestures = attachGestureGuard(canvas);
    const active = new Set<number>();
    let holding: number | undefined;
    let timer: number | undefined;
    let originX = 0,
        originY = 0;
    let exiting = false;
    let mouse = false;

    function unlock() {
        exiting = true;
        reset();
        openMenu();
    }
    function inCorner(e: PointerEvent) {
        const { clientX: x, clientY: y } = e;
        if (x < 0 || y < 0 || Math.max(e.width, e.height) > 42) return false;
        // Прежний угол остаётся рабочим, включая отступы безопасной области.
        if (x <= CORNER && y <= CORNER) return true;
        const rect = menuButton?.getBoundingClientRect();
        return !!rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    }

    function cancel() {
        if (timer !== undefined) window.clearTimeout(timer);
        timer = holding = undefined;
        delete canvas.dataset.holding;
    }
    function reset() {
        active.clear();
        guides?.cancel();
        cancel();
    }
    function down(e: PointerEvent) {
        if (exiting || active.has(e.pointerId) || e.button !== 0) return;
        e.preventDefault();
        active.add(e.pointerId);
        const clicked = e.pointerType === 'mouse' && e.currentTarget === menuButton;
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left,
            y = e.clientY - rect.top;
        if (!clicked) {
            if (guides) tap(x, y, e.pointerId);
            else tap(x, y);
        }
        try {
            canvas.setPointerCapture(e.pointerId);
        } catch {
            // Некоторые браузеры уже успели отменить контакт ладонью.
        }
        cancel();
        if (active.size !== 1 || !e.isPrimary || !inCorner(e)) return;
        mouse = clicked;
        originX = e.clientX;
        originY = e.clientY;
        holding = e.pointerId;
        if (mouse) return;
        canvas.dataset.holding = 'true';
        timer = window.setTimeout(unlock, HOLD_MS);
    }
    function move(e: PointerEvent) {
        if (guides && active.has(e.pointerId)) {
            const rect = canvas.getBoundingClientRect();
            guides.move(
                e.pointerId,
                e.clientX - rect.left,
                e.clientY - rect.top,
                rect.width,
                rect.height,
            );
        }
        if (
            e.pointerId === holding &&
            (Math.hypot(e.clientX - originX, e.clientY - originY) > SLOP || !inCorner(e))
        )
            cancel();
    }
    function up(e: PointerEvent) {
        active.delete(e.pointerId);
        guides?.release(e.pointerId);
        if (e.pointerId !== holding) return;
        if (mouse && e.type === 'pointerup' && inCorner(e)) unlock();
        else cancel();
    }
    const prevent = (e: Event) => e.preventDefault();
    function key(e: KeyboardEvent) {
        if ((e.ctrlKey || e.metaKey) && ['+', '=', '-', '0'].includes(e.key)) e.preventDefault();
    }
    const guard = new AbortController();
    const opts = { signal: guard.signal, passive: false };
    canvas.addEventListener('pointerdown', down, opts);
    menuButton?.addEventListener('pointerdown', down, opts);
    canvas.addEventListener('pointermove', move, opts);
    canvas.addEventListener('lostpointercapture', up, opts);
    window.addEventListener('pointerup', up, opts);
    window.addEventListener('pointercancel', up, opts);
    window.addEventListener('blur', reset, opts);
    window.addEventListener('resize', reset, opts);
    document.addEventListener('visibilitychange', reset, opts);
    window.addEventListener('keydown', key, opts);
    for (const name of ['contextmenu', 'wheel', 'dblclick', 'dragstart', 'touchmove']) {
        canvas.addEventListener(name, prevent, opts);
        menuButton?.addEventListener(name, prevent, opts);
    }
    return () => {
        reset();
        guard.abort();
        detachGestures();
    };
}
