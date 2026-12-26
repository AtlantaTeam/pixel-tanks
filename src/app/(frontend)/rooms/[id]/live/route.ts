import { roomAction } from '@/features/battle-rooms';
import { adjudicateRoomMove } from '@/features/game-engine';

export const runtime = 'nodejs';
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
    return roomAction(request, (await params).id, adjudicateRoomMove);
}
