import { createRoom } from '@/features/battle-rooms';

export const runtime = 'nodejs';
export const POST = (request: Request) => createRoom(request);
