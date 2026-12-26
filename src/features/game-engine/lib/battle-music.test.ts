import { battleMusic, musicSet } from '@/shared/lib/audio';
import { createSeededRandom } from '@/shared/lib/random';
import { useGameStore } from '../model/game.store';
import { bindBattleMusic, scoreShot } from './battle-music';
import { Bullet } from './bullet';
import { Ground } from './ground';
import { Tank } from './tank';
import type { GamePlay } from './game-play';
import { pickSkyPreset } from './sky-preset';

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    useGameStore.getState().resetGame();
});

it('связывает реальное небо и ход боя со звуком, отписывается при уходе', () => {
    const event = vi.spyOn(musicSet, 'event');
    const off = bindBattleMusic(42, true, battleMusic);
    const store = useGameStore.getState();
    store.startGame();
    expect(musicSet.panel.getState().scene).toMatchObject({
        sky: pickSkyPreset(42).id,
        classic: false,
    });
    store.setAngle(-0.7);
    expect(event).toHaveBeenLastCalledWith({ type: 'aim' });
    store.setTurn('enemy');
    expect(event).toHaveBeenLastCalledWith({ type: 'bot' });
    store.applyDamage('player', 77);
    expect(event).toHaveBeenLastCalledWith({ type: 'health', low: true });
    store.applyDamage('enemy', 100);
    expect(event).toHaveBeenLastCalledWith({ type: 'victory' });
    off?.();
    event.mockClear();
    store.setTurn('player');
    expect(event).not.toHaveBeenCalled();
});

it('прогнозирует длительность штатными шагами, не сдвигая снаряд', () => {
    vi.stubGlobal(
        'Path2D',
        class {
            addPath() {}
            rect() {}
        },
    );
    const ground = new Ground(800, 600, createSeededRandom(42));
    const shooter = new Tank(100, 400, 800, 600, -Math.PI / 4, []);
    const target = new Tank(600, 400, 800, 600, Math.PI, []);
    shooter.power = 13;
    const wind = 0.013;
    const bullet = new Bullet(800, 600, ground, shooter, target, wind);
    const ctx = {
        save() {},
        restore() {},
        setTransform() {},
        isPointInPath: () => false,
    } as unknown as CanvasRenderingContext2D;
    const game = { bullet, ctx, wind, callbacks: { onBattleEvent: battleMusic } } as GamePlay;
    const event = vi.spyOn(musicSet, 'event');
    vi.spyOn(musicSet, 'hasLayers').mockReturnValue(true);
    const initial = [bullet.x, bullet.y, bullet.dx, bullet.dy];
    scoreShot(game, shooter, ground);
    expect([bullet.x, bullet.y, bullet.dx, bullet.dy]).toEqual(initial);
    let ticks = 0;
    do {
        bullet.move();
        ticks++;
    } while (ticks < 1200 && !bullet.isHit(ctx));
    expect(event).toHaveBeenCalledWith({ type: 'shot', seconds: expect.closeTo(ticks / 60, 10) });
});

it('не считает прогноз при выключенном треке', () => {
    const event = vi.spyOn(musicSet, 'event');
    scoreShot({ bullet: {}, ctx: {} } as GamePlay, {} as Tank, {} as Ground);
    expect(event).not.toHaveBeenCalled();
});
