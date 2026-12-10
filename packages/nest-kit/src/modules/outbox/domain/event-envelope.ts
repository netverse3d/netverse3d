import { InvalidEventError } from './event-contracts';

export const EVENT_VERSION = 1;

export interface EventEnvelope {
  id: string;
  type: string;
  source: string;
  occurredAt: string;
  version: number;
  data: Record<string, unknown>;
}

export interface StoredEvent {
  id: string;
  type: string;
  tenantId: string | null;
  createdAt: Date;
  payload: unknown;
}

export function toEnvelope(event: StoredEvent, source: string): EventEnvelope {
  return {
    id: event.id,
    type: event.type,
    source,
    occurredAt: event.createdAt.toISOString(),
    version: EVENT_VERSION,
    data: { ...(event.payload as Record<string, unknown>), tenantId: event.tenantId },
  };
}

export function readEnvelope(payload: Buffer): EventEnvelope {
  let decoded: unknown;
  try {
    decoded = JSON.parse(payload.toString('utf8'));
  } catch {
    throw new InvalidEventError('event body is not valid JSON');
  }
  const isObject = decoded !== null && typeof decoded === 'object' && !Array.isArray(decoded);
  if (!isObject || typeof (decoded as { source?: unknown }).source !== 'string') {
    throw new InvalidEventError('event body is not an event envelope with a source');
  }
  return decoded as EventEnvelope;
}
