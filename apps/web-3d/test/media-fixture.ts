import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';

const PRESET_DIR = new URL('../../../packages/game-assets/exported/avatars/', import.meta.url);
const IMAGE_PATH = '/api/media-fixture/';

export const mediaCalls: string[] = [];

export const FIXTURE_PRESETS = Array.from({ length: 24 }, (_, index) => {
  const number = String(index + 1).padStart(2, '0');
  return { id: `preset-${number}`, mediaId: `00000000-0000-4000-8000-0000000000${number}` };
});

const uploads = new Map<string, Buffer>();

export const FIXTURE_PROVIDER_AVATAR = '00000000-0000-4000-a000-000000000001';
uploads.set(FIXTURE_PROVIDER_AVATAR, readFileSync(new URL('preset-20-256.webp', PRESET_DIR)));

export function fixtureMediaExists(mediaId: string) {
  return uploads.has(mediaId) || FIXTURE_PRESETS.some((preset) => preset.mediaId === mediaId);
}

function success(response: ServerResponse, result: unknown) {
  response
    .writeHead(200, { 'Content-Type': 'application/json' })
    .end(JSON.stringify({ code: 'SUCCESS', result }));
}

function imageOf(mediaId: string, size: string): Buffer | null {
  const preset = FIXTURE_PRESETS.find((item) => item.mediaId === mediaId);
  if (preset) return readFileSync(new URL(`${preset.id}-${size}.webp`, PRESET_DIR));
  return uploads.get(mediaId) ?? null;
}

export async function serveMediaFixture(
  request: IncomingMessage,
  response: ServerResponse,
  hasAccess: (request: IncomingMessage) => boolean,
) {
  const pathname = request.url?.split('?')[0] ?? '';
  if (pathname.startsWith(IMAGE_PATH)) {
    const [mediaId = '', file = ''] = pathname.slice(IMAGE_PATH.length).split('/');
    const image = imageOf(mediaId, file.replace('.webp', ''));
    if (!image) response.writeHead(404).end();
    else response.writeHead(200, { 'Content-Type': 'image/webp' }).end(image);
    return;
  }
  const path = pathname.replace('/api/media/v1/media/', '');
  mediaCalls.push(path);
  if (!hasAccess(request)) {
    response
      .writeHead(401, { 'Content-Type': 'application/json' })
      .end(JSON.stringify({ code: 'COMMON.UNAUTHENTICATED', message: 'Fixture error' }));
    return;
  }
  try {
    assert.equal(request.method, 'POST');
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const body = Buffer.concat(chunks);
    if (path === 'issue-download-urls') {
      const { mediaIds, variant } = JSON.parse(body.toString('utf8'));
      assert.ok(Array.isArray(mediaIds) && mediaIds.length <= 100);
      success(response, {
        items: mediaIds.filter(fixtureMediaExists).map((mediaId: string) => ({
          mediaId,
          downloadUrl: `${IMAGE_PATH}${mediaId}/${variant}.webp`,
          method: 'GET',
          expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        })),
      });
      return;
    }
    if (path === 'avatars') {
      assert.match(String(request.headers['content-type']), /^image\/(png|jpeg|webp)$/);
      const id = `00000000-0000-4000-9000-${String(uploads.size + 1).padStart(12, '0')}`;
      uploads.set(id, body);
      success(response, { id });
      return;
    }
    throw new Error(`Unexpected media route: ${path}`);
  } catch (error) {
    response.writeHead(500).end(String(error));
  }
}
