import type { AvatarSize, AvatarUrlSource } from '../types/player.ts';
import { useEffect, useSyncExternalStore } from 'react';

const noSubscription = () => () => undefined;

export function useAvatarUrl(
  avatars: AvatarUrlSource | null | undefined,
  mediaId: string | null | undefined,
  size: AvatarSize,
): { url: string | null; loading: boolean } {
  const wanted = Boolean(avatars && mediaId);
  const url = useSyncExternalStore(
    avatars ? (listener) => avatars.subscribe(listener) : noSubscription,
    () => (avatars && mediaId ? avatars.get(mediaId, size) : null),
    () => undefined,
  );
  useEffect(() => {
    if (avatars && mediaId) avatars.request(mediaId, size);
  }, [avatars, mediaId, size, url]);
  return { url: url ?? null, loading: wanted && url === undefined };
}
