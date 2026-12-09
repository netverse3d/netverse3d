import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { loadPresetManifest, presetMediaId } from '../src/modules/media/domain/system-avatars';
import { MediaRepository } from '../src/modules/media/repositories/media.repository';
import { SystemAvatarSeeder } from '../src/modules/media/services/system-avatar-seeder';
import { createTestApp, TestApp } from './support/test-app';

const SIZES = [256, 64];

async function writePresets(dir: string, ids: string[], background = '#5ce1ff'): Promise<void> {
  const presets = [];
  for (const id of ids) {
    const images: Record<string, { file: string; bytes: number; sha256: string }> = {};
    for (const size of SIZES) {
      const body = await sharp({ create: { width: size, height: size, channels: 3, background } })
        .webp()
        .toBuffer();
      const file = `${id}-${size}.webp`;
      writeFileSync(join(dir, file), body);
      images[size] = {
        file,
        bytes: body.length,
        sha256: createHash('sha256').update(body).digest('hex'),
      };
    }
    presets.push({ id, images });
  }
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ sizes: SIZES, presets }));
}

describe('ảnh đại diện vẽ sẵn', () => {
  let subject: TestApp;
  let prisma: PrismaService;
  let seeder: SystemAvatarSeeder;
  let dir: string;
  let ids: string[];

  beforeAll(async () => {
    subject = await createTestApp();
    prisma = subject.app.get(PrismaService);
    seeder = new SystemAvatarSeeder(subject.app.get(MediaRepository), subject.storage as never);
  });

  afterAll(() => subject.close());

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'avatar-presets-'));
    const run = Math.random().toString(36).slice(2, 8);
    ids = [`seed-${run}-a`, `seed-${run}-b`];
    await writePresets(dir, ids);
  });

  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const rows = () =>
    prisma.mediaObject.findMany({
      where: { id: { in: ids.map(presetMediaId) } },
      orderBy: { ownerId: 'asc' },
    });
  const firstRow = async () => (await rows())[0] as Awaited<ReturnType<typeof rows>>[number];

  it('nạp hai lần cho cùng một tập bản ghi, lần hai không đổi gì', async () => {
    expect(await seeder.seed(loadPresetManifest(dir))).toEqual({
      created: 2,
      updated: 0,
      unchanged: 0,
    });
    const first = await rows();
    expect(first).toHaveLength(2);
    for (const media of first) {
      expect(media).toMatchObject({
        mediaClass: 'SYSTEM_ASSET',
        purpose: 'AVATAR',
        status: 'ACTIVE',
        visibility: 'PUBLIC',
        tenantId: null,
        contentType: 'image/webp',
      });
      const small = media.objectKey.replace(/avatar-256\.webp$/, 'avatar-64.webp');
      expect(subject.storage.has(media.bucket, media.objectKey)).toBe(true);
      expect(subject.storage.has(media.bucket, small)).toBe(true);
    }

    expect(await seeder.seed(loadPresetManifest(dir))).toEqual({
      created: 0,
      updated: 0,
      unchanged: 2,
    });
    expect(await rows()).toEqual(first);
  });

  it('cùng mã ảnh luôn ra cùng mã media', () => {
    expect(presetMediaId('preset-01')).toBe(presetMediaId('preset-01'));
    expect(presetMediaId('preset-01')).not.toBe(presetMediaId('preset-02'));
    expect(presetMediaId('preset-01')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('tệp đổi thì cập nhật ảnh trong kho', async () => {
    await seeder.seed(loadPresetManifest(dir));
    await writePresets(dir, ids, '#ff5cc8');
    expect(await seeder.seed(loadPresetManifest(dir))).toEqual({
      created: 0,
      updated: 2,
      unchanged: 0,
    });
    const media = await firstRow();
    const stored = subject.storage.body(media.bucket, media.objectKey);
    const { dominant } = await sharp(stored).stats();
    expect(dominant.r).toBeGreaterThan(dominant.g);
  });

  it('ảnh mất khỏi kho thì ghi lại dù bản ghi còn', async () => {
    await seeder.seed(loadPresetManifest(dir));
    const media = await firstRow();
    await subject.storage.remove(media.bucket, media.objectKey);
    expect((await seeder.seed(loadPresetManifest(dir))).updated).toBe(1);
    expect(subject.storage.has(media.bucket, media.objectKey)).toBe(true);
  });

  it('thiếu tệp thì báo lỗi trước khi ghi gì', async () => {
    unlinkSync(join(dir, `${ids[1]}-64.webp`));
    expect(() => loadPresetManifest(dir)).toThrow(`${ids[1]}-64.webp`);
    expect(await rows()).toHaveLength(0);
  });

  it('mã kiểm tệp sai thì báo lỗi', () => {
    writeFileSync(join(dir, `${ids[0]}-256.webp`), Buffer.from('tampered'));
    expect(() => loadPresetManifest(dir)).toThrow(`${ids[0]}-256.webp`);
  });
});
