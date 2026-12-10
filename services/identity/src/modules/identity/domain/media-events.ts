import type { EventEnvelope } from '@netverse/nest-kit';

export const MEDIA_EVENT_SOURCE = 'media';

export function deletedMediaOf(event: EventEnvelope): string | null {
  if (event.source !== MEDIA_EVENT_SOURCE || event.type !== 'media.deleted') return null;
  return String(event.data.mediaId);
}
