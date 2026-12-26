import { act, render } from '@testing-library/react';
import { patchPlayerSettings } from '@/shared/lib/player-settings';
import { vi } from 'vitest';
import type { TReplay, TReplayV6 } from '@/entities/replays';
import { WEAPON_KIND_ORDER } from '@/shared/model';
import type { TGamePlayCallbacks } from '../../lib/game-play';
import { REPLAY_MOVE_DELAY_MS } from '../../lib/replay-driver';
import { useGameStore } from '../../model/game.store';
import { ReplayCanvas } from './replay-canvas';

type TWeaponStub = { id: number; name: string };

// Мок GamePlay: даёт драйверу «готовый к ходу» движок без Canvas и картинок.
// captured.current — последний созданный инстанс, чтобы дёргать его из тестов.
const { captured } = vi.hoisted(() => ({
    captured: { current: null as Record<string, unknown> | null },
}));

vi.mock('../../lib/game-play', () => ({
    GamePlay: class {
        leftTank = {
            isActive: true,
            dx: 0,
            dy: 0,
            weapons: [{ id: 0, name: 'Bullet' }] as TWeaponStub[],
            gunpointAngle: 0,
            power: 10,
        };
        rightTank = { dx: 0, dy: 0, x: 200, tankWidth: 40, y: 150, tankHeight: 30 };
        ground = { isFalling: false };
        bullet = undefined;
        isFireMode = false;
        isPaused = false;
        setPaused(paused: boolean) {
            this.isPaused = paused;
        }
        isMoveMode = false;
        changeTankPosition = vi.fn();
        onFire = vi.fn(() => {
            this.isFireMode = true;
        });
        setArenaInsets = vi.fn();
        loadImages = vi.fn();
        destroy = vi.fn();
        isOver = false;
        stop = vi.fn(() => {
            this.isOver = true;
        });
        constructor(
            _canvas: unknown,
            _weapons: unknown,
            readonly callbacks: TGamePlayCallbacks,
        ) {
            captured.current = this as unknown as Record<string, unknown>;
        }
    },
}));

const REPLAY: TReplay = {
    seed: 42,
    width: 800,
    height: 600,
    moves: [{ kind: 'fire', angle: -0.75, power: 12 }],
};

const SLOTS = [...WEAPON_KIND_ORDER, WEAPON_KIND_ORDER[0]];
const CLASSIC: TReplayV6 = {
    ...REPLAY,
    version: 6,
    rulesVersion: 1,
    botLevel: 1,
    mode: 'standard',
    insets: { top: 98, bottom: 124 },
    arsenal: { player: SLOTS, enemy: SLOTS },
    moves: [{ kind: 'fire', slot: 0, angle: -0.75, power: 20 }],
};

describe('ReplayCanvas (воспроизведение реплея)', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        captured.current = null;
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('смена языка на паузе не перезапускает запись и не повторяет ход', () => {
        const view = render(<ReplayCanvas replay={REPLAY} />);
        const game = captured.current!;
        const callbacks = game.callbacks as TGamePlayCallbacks;
        act(() => vi.advanceTimersByTime(REPLAY_MOVE_DELAY_MS + 300));
        view.rerender(<ReplayCanvas replay={REPLAY} paused />);
        try {
            act(() => patchPlayerSettings({ locale: 'en' }));
            act(() => vi.advanceTimersByTime(2000));
            expect(captured.current).toBe(game);
            expect(callbacks.getLocale?.()).toBe('en');
            expect(game.isPaused).toBe(true);
            expect(game.onFire).toHaveBeenCalledOnce();
            expect(game.destroy).not.toHaveBeenCalled();
        } finally {
            view.unmount();
            patchPlayerSettings({ locale: 'auto' });
        }
    });

    it('проигрывает записанный ход через движок без ввода игрока', () => {
        render(<ReplayCanvas replay={REPLAY} />);
        const game = captured.current as unknown as {
            leftTank: { gunpointAngle: number; power: number; weapons: TWeaponStub[] };
            onFire: ReturnType<typeof vi.fn>;
            loadImages: ReturnType<typeof vi.fn>;
        };

        expect(game.loadImages).toHaveBeenCalled();
        act(() => {
            vi.advanceTimersByTime(REPLAY_MOVE_DELAY_MS + 300);
        });

        expect(game.leftTank.gunpointAngle).toBe(-0.75);
        expect(game.leftTank.power).toBe(12);
        expect(game.onFire).toHaveBeenCalledWith(game.leftTank.weapons[0]);
    });

    it('ждёт, пока движок занят, вместо форсирования хода', () => {
        render(<ReplayCanvas replay={REPLAY} />);
        const game = captured.current as unknown as {
            isFireMode: boolean;
            onFire: ReturnType<typeof vi.fn>;
        };
        game.isFireMode = true;

        act(() => {
            vi.advanceTimersByTime(REPLAY_MOVE_DELAY_MS * 5);
        });

        expect(game.onFire).not.toHaveBeenCalled();
    });

    it('не засчитывает время паузы между ходами записи', () => {
        const { rerender } = render(<ReplayCanvas replay={REPLAY} />);
        const game = captured.current!;
        act(() => {
            vi.advanceTimersByTime(200);
        });
        rerender(<ReplayCanvas replay={REPLAY} paused />);
        act(() => {
            vi.advanceTimersByTime(10_000);
        });
        expect(game.onFire).not.toHaveBeenCalled();
        rerender(<ReplayCanvas replay={REPLAY} />);
        act(() => {
            vi.advanceTimersByTime(200);
        });
        expect(game.onFire).not.toHaveBeenCalled();
        act(() => {
            vi.advanceTimersByTime(REPLAY_MOVE_DELAY_MS);
        });
        expect(game.onFire).toHaveBeenCalledOnce();
    });

    it.each([
        { format: 'v6.1', replay: CLASSIC, finishes: true },
        { format: 'v2–v5', replay: REPLAY, finishes: false },
    ])(
        '$format — при нуле HP соблюдает правило завершения своей записи',
        ({ replay, finishes }) => {
            render(<ReplayCanvas replay={replay} />);
            const game = captured.current as unknown as {
                callbacks: TGamePlayCallbacks;
                isFireMode: boolean;
                stop: ReturnType<typeof vi.fn>;
            };
            act(() => {
                vi.advanceTimersByTime(REPLAY_MOVE_DELAY_MS + 300);
                expect(game.isFireMode).toBe(true);
                useGameStore.setState({ hp: { player: 80, enemy: 10 } });
                game.callbacks.onTankHit({
                    hittedIsLeft: false,
                    leftActive: true,
                    power: 20,
                    x: 200,
                    y: 150,
                });
                vi.advanceTimersByTime(200);
            });
            expect(useGameStore.getState().hp).toEqual({ player: 80, enemy: 0 });
            expect(useGameStore.getState().isGameOver).toBe(finishes);
            expect(game.stop).toHaveBeenCalledTimes(finishes ? 1 : 0);
        },
    );

    it('останавливает таймер воспроизведения и движок при анмаунте', () => {
        const { unmount } = render(<ReplayCanvas replay={REPLAY} />);
        const game = captured.current as unknown as {
            destroy: ReturnType<typeof vi.fn>;
            onFire: ReturnType<typeof vi.fn>;
        };

        unmount();
        act(() => {
            vi.advanceTimersByTime(REPLAY_MOVE_DELAY_MS * 5);
        });

        expect(game.destroy).toHaveBeenCalled();
        expect(game.onFire).not.toHaveBeenCalled();
    });
});
