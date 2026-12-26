import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { TRoomSnapshot, TRoomRequest, TRoomCommand } from '@/entities/rooms';
import { RoomSession } from './room-session';

const ID = 'A'.repeat(22);
const initial: TRoomSnapshot = {
    seat: 0,
    joined: true,
    presence: ['here', 'here'],
    cursor: 'start',
    highFive: false,
    reaction: null,
    game: {
        no: 1,
        setup: {
            mode: 'duel',
            first: 0,
            assist: [false, true],
            seed: '42',
            rulesVersion: 2,
            world: 'moon',
            field: { width: 760, height: 740, insets: { top: 130, bottom: 186 } },
        },
        moves: [],
        hp: { player: 100, enemy: 100 },
        lastAt: 100,
        turn: 0,
        replay: null,
    },
};
const fire = { kind: 'fire', angle: -0.8, power: 7, slot: 0 } as const;
const committed: TRoomSnapshot = {
    ...initial,
    cursor: 'accepted',
    game: { ...initial.game, turn: 1, moves: [{ ...fire, side: 'player', pilot: 0 }] },
};

beforeEach(() => {
    sessionStorage.clear();
});
afterEach(() => {
    vi.unstubAllGlobals();
    sessionStorage.clear();
});

it.each([true, false])(
    'потерянный ответ, перезагрузка и повтор без второго расхода, запись уже на сервере = %s',
    async (saved) => {
        const commands: TRoomCommand[] = [];
        let snapshot = initial;
        vi.stubGlobal(
            'fetch',
            vi.fn(async (_url: string, options: RequestInit) => {
                const cmd: TRoomRequest = JSON.parse(String(options.body));
                if (cmd.type === 'watch') {
                    if (cmd.presence === 'away') return new Response(null, { status: 204 });
                    return new Promise<Response>((_, reject) => {
                        options.signal?.addEventListener(
                            'abort',
                            () => reject(new DOMException('', 'AbortError')),
                            { once: true },
                        );
                    });
                }
                if (cmd.type === 'move') {
                    commands.push(cmd);
                    if (commands.length === 1) {
                        if (saved) snapshot = committed;
                        throw new TypeError('Обрыв сети');
                    }
                    snapshot = committed;
                }
                return Response.json(snapshot);
            }),
        );
        const first = new RoomSession(ID);
        const leave = first.start();
        try {
            await vi.waitFor(() => expect(first.canPlay(1, 0)).toBe(true));
            expect(first.submit(1, 0, fire)).toBe(true);
            expect(first.submit(1, 0, fire)).toBe(false);
            await vi.waitFor(() => expect(first.get().problem).toBe('retry'));
        } finally {
            leave();
        }
        const again = new RoomSession(ID);
        const close = again.start();
        try {
            await vi.waitFor(() => expect(again.get().room?.game.turn).toBe(1));
            expect(commands).toHaveLength(saved ? 1 : 2);
            if (!saved) expect(commands[0]).toEqual(commands[1]);
            expect(again.canPlay(1, 1)).toBe(false);
            expect(again.get().sending).toBe(false);
            expect(sessionStorage.getItem('pt-move.' + ID)).toBeNull();
        } finally {
            close();
        }
    },
);
