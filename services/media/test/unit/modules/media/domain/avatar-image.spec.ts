import sharp from 'sharp';
import { AppException } from '@netverse/nest-kit';
import {
  AVATAR_SIZES,
  renderAvatarVariants,
} from '../../../../../src/modules/media/domain/avatar-image';

function solid(width: number, height: number, background = '#5ce1ff') {
  return sharp({ create: { width, height, channels: 3, background } });
}

async function rejection(input: Buffer, declaredType: string): Promise<unknown> {
  try {
    await renderAvatarVariants(input, declaredType);
  } catch (error) {
    if (error instanceof AppException) {
      return { code: error.definition.code, details: error.details };
    }
    throw error;
  }
  throw new Error('expected the image to be rejected');
}

describe('ảnh đại diện tải lên', () => {
  it('xuất WebP vuông 256 và 64 px, không còn EXIF', async () => {
    const photo = await solid(640, 400)
      .withExif({ IFD0: { Copyright: 'someone', Make: 'camera' } })
      .jpeg()
      .toBuffer();
    expect((await sharp(photo).metadata()).exif).toBeDefined();

    const variants = await renderAvatarVariants(photo, 'image/jpeg');

    expect(Object.keys(variants).map(Number).sort()).toEqual([...AVATAR_SIZES].sort());
    for (const size of AVATAR_SIZES) {
      const meta = await sharp(variants[size]).metadata();
      expect(meta).toMatchObject({ format: 'webp', width: size, height: size });
      expect(meta.exif).toBeUndefined();
      expect(meta.icc).toBeUndefined();
      expect(meta.xmp).toBeUndefined();
    }
  });

  it('nhận PNG và WebP tĩnh, cạnh đúng 4096 px', async () => {
    const png = await solid(4096, 8).png().toBuffer();
    const webp = await solid(32, 48).webp().toBuffer();
    await expect(renderAvatarVariants(png, 'image/png')).resolves.toBeDefined();
    await expect(renderAvatarVariants(webp, 'image/webp')).resolves.toBeDefined();
  });

  it('từ chối ảnh động', async () => {
    const first = await solid(16, 16).png().toBuffer();
    const second = await solid(16, 16, '#ff5cc8').png().toBuffer();
    const animated = await sharp([first, second], { join: { animated: true } })
      .webp()
      .toBuffer();
    expect(await rejection(animated, 'image/webp')).toMatchObject({
      code: 'MEDIA.INVALID_IMAGE',
      details: { reason: 'animated' },
    });
  });

  it('từ chối ảnh GIF dù khai là PNG', async () => {
    const gif = await solid(16, 16).gif().toBuffer();
    expect(await rejection(gif, 'image/png')).toMatchObject({
      details: { reason: 'signature' },
    });
  });

  it('từ chối ảnh có cạnh 4097 px', async () => {
    const wide = await solid(4097, 8).png().toBuffer();
    expect(await rejection(wide, 'image/png')).toMatchObject({
      details: { reason: 'dimensions', maxSide: 4096 },
    });
  });

  it('từ chối ảnh nén mạnh có cạnh quá lớn mà không giải mã cả ảnh', async () => {
    const huge = await solid(16000, 16000).png({ compressionLevel: 9 }).toBuffer();
    const started = performance.now();
    expect(await rejection(huge, 'image/png')).toMatchObject({
      details: { reason: 'dimensions', maxSide: 4096 },
    });
    expect(performance.now() - started).toBeLessThan(500);
  }, 60000);

  it('từ chối khi byte đầu tệp khác loại khai báo', async () => {
    const jpeg = await solid(16, 16).jpeg().toBuffer();
    expect(await rejection(jpeg, 'image/png')).toMatchObject({
      details: { reason: 'signature' },
    });
  });

  it('từ chối tệp không phải ảnh và ảnh hỏng', async () => {
    const png = await solid(64, 64).png().toBuffer();
    expect(await rejection(Buffer.from('<svg></svg>'), 'image/png')).toMatchObject({
      details: { reason: 'signature' },
    });
    expect(await rejection(png.subarray(0, 40), 'image/png')).toMatchObject({
      details: { reason: 'unreadable' },
    });
  });

  it('từ chối loại ngoài PNG, JPEG, WebP', async () => {
    const gif = await solid(16, 16).gif().toBuffer();
    expect(await rejection(gif, 'image/gif')).toMatchObject({
      details: { reason: 'type' },
    });
  });
});
