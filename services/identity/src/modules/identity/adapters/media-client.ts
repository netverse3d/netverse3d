import { Injectable, Logger } from '@nestjs/common';
import { AppException } from '@netverse/nest-kit';
import { AppConfig } from '../../../config/app-config';
import { KeysService } from '../../keys/services/keys.service';
import type { MediaSummary } from '../domain/avatar';
import { IdentityErrorCode } from '../identity-error-codes';

const MEDIA_TIMEOUT_MS = 5_000;
const MEDIA_TOKEN_TTL_SECONDS = 60;

@Injectable()
export class MediaClient {
  private readonly logger = new Logger(MediaClient.name);

  constructor(
    private readonly config: AppConfig,
    private readonly keys: KeysService,
  ) {}

  async findMedia(mediaId: string, principalId: string): Promise<MediaSummary | null> {
    const response = await this.call(`/v1/media/${encodeURIComponent(mediaId)}`, principalId);
    if (response.status === 404) return null;
    if (!response.ok) throw this.unavailable(`media answered ${response.status}`);
    const { result } = (await response.json()) as { result: MediaSummary };
    return result;
  }

  async importAvatar(
    principalId: string,
    body: Buffer,
    contentType: string,
  ): Promise<{ kind: 'stored'; mediaId: string } | { kind: 'rejected'; status: number }> {
    const response = await this.call('/v1/media/avatars', principalId, {
      method: 'POST',
      headers: { 'content-type': contentType },
      body: new Uint8Array(body),
    });
    if (response.status >= 500 || response.status === 429) {
      throw this.unavailable(`media answered ${response.status}`);
    }
    if (!response.ok) return { kind: 'rejected', status: response.status };
    const { result } = (await response.json()) as { result: { id: string } };
    return { kind: 'stored', mediaId: result.id };
  }

  private async call(path: string, principalId: string, init: RequestInit = {}): Promise<Response> {
    const { apiUrl, audience } = this.config.media;
    if (!apiUrl) throw this.unavailable('MEDIA_API_URL is not configured');
    const token = await this.keys.sign({ roles: [] }, principalId, {
      audience,
      ttlSeconds: MEDIA_TOKEN_TTL_SECONDS,
    });
    try {
      return await fetch(`${apiUrl.replace(/\/+$/, '')}${path}`, {
        ...init,
        headers: { ...init.headers, authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(MEDIA_TIMEOUT_MS),
      });
    } catch (error) {
      throw this.unavailable(error instanceof Error ? error.message : String(error));
    }
  }

  private unavailable(reason: string): AppException {
    this.logger.warn(`media call failed: ${reason}`);
    return new AppException(IdentityErrorCode.MEDIA_UNAVAILABLE);
  }
}
