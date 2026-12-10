import type { AvatarSize, AvatarUrlSource } from '../types/player.ts';

export type { AvatarSize } from '../types/player.ts';
export type AvatarUrlFetch = (
  mediaIds: readonly string[],
  size: AvatarSize,
) => Promise<Record<string, string>>;

type Entry = { url: string | null; expiresAt: number };

const URL_LIFETIME_MS = 55 * 60_000;
const REFRESH_MARGIN_MS = 2 * 60_000;
const MISSING_RETRY_MS = 5 * 60_000;

export class AvatarUrls implements AvatarUrlSource {
  private readonly entries = new Map<string, Entry>();
  private readonly queued = new Map<AvatarSize, Set<string>>();
  private readonly inFlight = new Set<string>();
  private readonly listeners = new Set<() => void>();
  private scheduled = false;
  private readonly fetchUrls: AvatarUrlFetch;
  private readonly now: () => number;
  private readonly lifetimeMs: number;

  constructor(
    fetchUrls: AvatarUrlFetch,
    now: () => number = Date.now,
    lifetimeMs = URL_LIFETIME_MS,
  ) {
    this.fetchUrls = fetchUrls;
    this.now = now;
    this.lifetimeMs = lifetimeMs;
  }

  get(mediaId: string, size: AvatarSize): string | null | undefined {
    return this.entries.get(`${size}:${mediaId}`)?.url;
  }

  request(mediaId: string, size: AvatarSize): void {
    const key = `${size}:${mediaId}`;
    const entry = this.entries.get(key);
    if (this.inFlight.has(key)) return;
    if (entry && entry.expiresAt - REFRESH_MARGIN_MS > this.now()) return;
    const batch = this.queued.get(size) ?? new Set<string>();
    batch.add(mediaId);
    this.queued.set(size, batch);
    if (!this.scheduled) {
      this.scheduled = true;
      queueMicrotask(() => this.flush());
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private flush(): void {
    this.scheduled = false;
    for (const [size, ids] of this.queued) void this.load([...ids], size);
    this.queued.clear();
  }

  private async load(ids: string[], size: AvatarSize): Promise<void> {
    const keys = ids.map((id) => `${size}:${id}`);
    for (const key of keys) this.inFlight.add(key);
    try {
      const urls = await this.fetchUrls(ids, size);
      const now = this.now();
      for (const id of ids) {
        const url = urls[id] ?? null;
        this.entries.set(`${size}:${id}`, {
          url,
          expiresAt: now + (url ? this.lifetimeMs : MISSING_RETRY_MS),
        });
      }
      for (const listener of this.listeners) listener();
    } catch {
      const now = this.now();
      for (const id of ids) this.entries.set(`${size}:${id}`, { url: null, expiresAt: now });
      for (const listener of this.listeners) listener();
    } finally {
      for (const key of keys) this.inFlight.delete(key);
    }
  }
}
