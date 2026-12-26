import type { TouchEvent } from 'react';

/** После оттяжки или быстрого свайпа браузер может не прислать click.
 * При отпускании внутри кнопки принимаем касание и гасим отложенный клик. */
export function activateOnTouch(event: TouchEvent<HTMLButtonElement>, activate?: () => void) {
    if (!activate || !event.cancelable) return;
    event.preventDefault();
    if (event.touches.length || event.changedTouches.length !== 1) return;
    const { clientX, clientY } = event.changedTouches[0];
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    if (clientX >= left && clientX <= right && clientY >= top && clientY <= bottom) activate();
}
