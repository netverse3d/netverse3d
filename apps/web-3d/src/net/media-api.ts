import { apiRequest } from './api-request.ts';
import type { AvatarSize } from './avatar-urls.ts';

const BASE = '/api/media/v1/media';
const BATCH_LIMIT = 100;

type DownloadItem = { mediaId: string; downloadUrl: string };

export const mediaApi = {
  async avatarUrls(accessToken: string, mediaIds: readonly string[], size: AvatarSize) {
    const urls: Record<string, string> = {};
    for (let start = 0; start < mediaIds.length; start += BATCH_LIMIT) {
      const { items } = await apiRequest<{ items: DownloadItem[] }>(`${BASE}/issue-download-urls`, {
        body: { mediaIds: mediaIds.slice(start, start + BATCH_LIMIT), variant: size },
        accessToken,
      });
      for (const item of items) urls[item.mediaId] = item.downloadUrl;
    }
    return urls;
  },
  uploadAvatar: (accessToken: string, image: Blob) =>
    apiRequest<{ id: string }>(`${BASE}/avatars`, { body: image, accessToken }),
};
