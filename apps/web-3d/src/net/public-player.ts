import type { ProfileLookup, PublicPlayer } from '../types/player.ts';
import { ApiError } from './api-request.ts';

const REFUSALS: Record<string, 'locked' | 'missing'> = {
  'IDENTITY.PLAYER_LOCKED': 'locked',
  'IDENTITY.PLAYER_NOT_FOUND': 'missing',
};

export async function lookupPublicPlayer(
  read: () => Promise<PublicPlayer>,
): Promise<ProfileLookup> {
  try {
    return { profile: await read() };
  } catch (reason) {
    return { error: (reason instanceof ApiError && REFUSALS[reason.code]) || 'failed' };
  }
}
