import sharp, { type Metadata } from 'sharp';
import { AppException } from '@netverse/nest-kit';
import { MediaErrorCode } from '../media-error-codes';
import { normalizeContentType } from './object-file-name';

export const AVATAR_SIZES = [256, 64] as const;
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_MAX_SIDE = 4096;
export const AVATAR_CONTENT_TYPE = 'image/webp';

export type AvatarSize = (typeof AVATAR_SIZES)[number];
export type AvatarVariants = Record<AvatarSize, Buffer>;

const SIGNATURES: Record<string, (bytes: Buffer) => boolean> = {
  'image/png': (bytes) =>
    bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (bytes) => bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
  'image/webp': (bytes) =>
    bytes.subarray(0, 4).toString('latin1') === 'RIFF' &&
    bytes.subarray(8, 12).toString('latin1') === 'WEBP',
};

const SHARP_FORMATS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/webp': 'webp',
};

export const AVATAR_CONTENT_TYPES = Object.keys(SIGNATURES);

function rejected(details: Record<string, unknown>): AppException {
  return new AppException(MediaErrorCode.INVALID_IMAGE, { details });
}

const DECODE_OPTIONS = {
  failOn: 'error',
  limitInputPixels: AVATAR_MAX_SIDE * AVATAR_MAX_SIDE,
} as const;

async function readHeader(input: Buffer): Promise<Metadata> {
  try {
    return await sharp(input, { failOn: 'error' }).metadata();
  } catch {
    throw rejected({ reason: 'unreadable' });
  }
}

async function decodeFully(input: Buffer): Promise<void> {
  try {
    await sharp(input, DECODE_OPTIONS).stats();
  } catch {
    throw rejected({ reason: 'unreadable' });
  }
}

export async function renderAvatarVariants(
  input: Buffer,
  declaredType: string,
): Promise<AvatarVariants> {
  const contentType = normalizeContentType(declaredType);
  const matchesSignature = SIGNATURES[contentType];
  if (!matchesSignature) {
    throw rejected({ reason: 'type', allowedTypes: AVATAR_CONTENT_TYPES });
  }
  if (input.length > AVATAR_MAX_BYTES) {
    throw rejected({ reason: 'size', maxBytes: AVATAR_MAX_BYTES });
  }
  if (!matchesSignature(input)) {
    throw rejected({ reason: 'signature' });
  }

  const metadata = await readHeader(input);
  if (metadata.format !== SHARP_FORMATS[contentType]) {
    throw rejected({ reason: 'signature' });
  }
  if ((metadata.pages ?? 1) > 1) {
    throw rejected({ reason: 'animated' });
  }
  if (metadata.width > AVATAR_MAX_SIDE || metadata.height > AVATAR_MAX_SIDE) {
    throw rejected({ reason: 'dimensions', maxSide: AVATAR_MAX_SIDE });
  }
  await decodeFully(input);

  const render = (size: AvatarSize) =>
    sharp(input, DECODE_OPTIONS)
      .autoOrient()
      .resize(size, size, { fit: 'cover', position: 'centre' })
      .webp({ quality: 86 })
      .toBuffer();
  const [large, small] = await Promise.all([render(256), render(64)]);
  return { 256: large, 64: small };
}

export const AVATAR_UPLOAD_POLICY = {
  allowedTypes: AVATAR_CONTENT_TYPES,
  maxBytes: AVATAR_MAX_BYTES,
};

export const AVATAR_OWNER_TYPE = 'account';

export function avatarVariantKey(objectKey: string, size: AvatarSize): string {
  return `${objectKey.slice(0, objectKey.lastIndexOf('/') + 1)}avatar-${size}.webp`;
}

export function storedObjectKeys(media: { objectKey: string; purpose: string | null }): string[] {
  if (media.purpose !== 'AVATAR') {
    return [media.objectKey];
  }
  const variants = AVATAR_SIZES.map((size) => avatarVariantKey(media.objectKey, size));
  return [...new Set([media.objectKey, ...variants])];
}
