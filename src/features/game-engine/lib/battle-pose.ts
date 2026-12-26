import { emptyPose, settlePose } from './battle-shot';

/** Рисуем корпус по той же паре опор, по которой считаются удар и дистанция до брони. */
export class BattlePose {
    readonly armor = emptyPose();
    a = 1;
    b = 0;
    c = 0;
    d = 1;
    e = 0;
    f = 0;

    constructor(private readonly scale: number) {}

    settle(heights: readonly number[], left: number, fieldHeight: number) {
        const box = this.armor;
        settlePose(heights, fieldHeight, left, this.scale, box);
        // bodyRect() округляет левый верхний угол. Совмещаем именно центр
        // нарисованного прямоугольника с центром брони из модели.
        const cx = Math.trunc(left) + box.halfWidth;
        const cy = Math.trunc(box.bottom - 2 * box.halfHeight) + box.halfHeight;
        this.a = this.d = box.axisX;
        this.b = box.axisY;
        this.c = -box.axisY;
        this.e = box.x - this.a * cx - this.c * cy;
        this.f = box.y - this.b * cx - this.d * cy;
    }
}
