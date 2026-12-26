import type { TouchEvent } from 'react';

/** Сразу после оттяжки click иногда пропадает. Открываем по touchend и
 * отменяем отложенный клик, иначе он попадает в крестик уже открытой паузы. */
export function pauseOnTouch(event: TouchEvent<HTMLButtonElement>, pause?: () => void) {
    if (!pause || !event.cancelable) return;
    event.preventDefault();
    if (event.touches.length || event.changedTouches.length !== 1) return;
    const { clientX, clientY } = event.changedTouches[0];
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    if (clientX >= left && clientX <= right && clientY >= top && clientY <= bottom) pause();
}
