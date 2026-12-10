import { Injectable, Logger } from '@nestjs/common';
import { AppConfig } from '../../../config/app-config';
import { MediaClient } from '../adapters/media-client';
import {
  isAllowedProviderAvatar,
  PROVIDER_AVATAR_MAX_ATTEMPTS,
  PROVIDER_AVATAR_MAX_BYTES,
  PROVIDER_AVATAR_TYPES,
} from '../domain/provider-avatar';
import { PrincipalRepository, PrincipalRow } from '../repositories/principal.repository';

const BATCH_SIZE = 20;
const DOWNLOAD_TIMEOUT_MS = 5_000;

type ImportOutcome =
  | { kind: 'stored'; mediaId: string }
  | { kind: 'dropped'; reason: string }
  | { kind: 'retry'; reason: string };

class RetryLater extends Error {}

async function readCapped(response: Response, maxBytes: number): Promise<Buffer | null> {
  if (Number(response.headers.get('content-length') ?? 0) > maxBytes) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.length;
    if (size > maxBytes) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

@Injectable()
export class ProviderAvatarImportService {
  private readonly logger = new Logger(ProviderAvatarImportService.name);

  constructor(
    private readonly config: AppConfig,
    private readonly principals: PrincipalRepository,
    private readonly media: MediaClient,
  ) {}

  async importPending(): Promise<number> {
    const pending = await this.principals.findPendingProviderAvatars(BATCH_SIZE);
    for (const principal of pending) {
      await this.settle(principal, await this.importOne(principal));
    }
    return pending.length;
  }

  private async importOne(principal: PrincipalRow): Promise<ImportOutcome> {
    const url = principal.avatarUrl as string;
    if (!isAllowedProviderAvatar(url, this.config.providerAvatars.origins)) {
      return { kind: 'dropped', reason: 'host is not a provider photo host' };
    }
    try {
      const image = await this.download(url);
      if (typeof image === 'string') return { kind: 'dropped', reason: image };
      const stored = await this.media.importAvatar(principal.id, image.body, image.contentType);
      return stored.kind === 'stored'
        ? stored
        : { kind: 'dropped', reason: `media refused the photo (${stored.status})` };
    } catch (error) {
      return { kind: 'retry', reason: error instanceof Error ? error.message : String(error) };
    }
  }

  private async download(url: string): Promise<{ body: Buffer; contentType: string } | string> {
    let response: Response;
    try {
      response = await fetch(url, {
        redirect: 'error',
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
      });
    } catch (error) {
      throw new RetryLater(error instanceof Error ? error.message : String(error));
    }
    if (response.status >= 500 || response.status === 429) {
      throw new RetryLater(`provider answered ${response.status}`);
    }
    if (!response.ok) return `provider answered ${response.status}`;
    const contentType = (response.headers.get('content-type') ?? '').split(';')[0]?.trim() ?? '';
    if (!PROVIDER_AVATAR_TYPES.includes(contentType)) return `unexpected type ${contentType}`;
    const body = await readCapped(response, PROVIDER_AVATAR_MAX_BYTES);
    return body ? { body, contentType } : 'photo is larger than allowed';
  }

  private async settle(principal: PrincipalRow, outcome: ImportOutcome): Promise<void> {
    if (outcome.kind === 'stored') {
      await this.principals.update(principal.id, {
        providerAvatarMediaId: outcome.mediaId,
        avatarUrl: null,
        avatarImportAttempts: 0,
      });
      return;
    }
    const attempts = principal.avatarImportAttempts + 1;
    if (outcome.kind === 'retry' && attempts < PROVIDER_AVATAR_MAX_ATTEMPTS) {
      this.logger.warn(`provider photo of ${principal.id} will be retried: ${outcome.reason}`);
      await this.principals.update(principal.id, { avatarImportAttempts: attempts });
      return;
    }
    this.logger.warn(`provider photo of ${principal.id} skipped: ${outcome.reason}`);
    await this.principals.update(principal.id, { avatarUrl: null, avatarImportAttempts: 0 });
  }
}
