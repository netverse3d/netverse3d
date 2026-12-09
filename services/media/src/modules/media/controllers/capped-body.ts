import type { Request } from 'express';
import { AppException } from '@netverse/nest-kit';
import { MediaErrorCode } from '../media-error-codes';

const DRAIN_FACTOR = 4;

export async function readCappedBody(request: Request, maxBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size <= maxBytes) {
      chunks.push(chunk as Buffer);
    } else if (size > maxBytes * DRAIN_FACTOR) {
      request.destroy();
      break;
    }
  }
  if (size > maxBytes) {
    throw new AppException(MediaErrorCode.SIZE_EXCEEDED, { details: { maxBytes } });
  }
  return Buffer.concat(chunks);
}
