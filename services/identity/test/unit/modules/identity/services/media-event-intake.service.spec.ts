import { InvalidEventError, NoneEventConsumer } from '@netverse/nest-kit';
import { MediaEventIntakeService } from '../../../../../src/modules/identity/services/media-event-intake.service';

const MEDIA = '5e8d1c2a-3b4f-4a6e-9c7d-8f0a1b2c3d4e';

function payload(overrides: Record<string, unknown> = {}, data: Record<string, unknown> = {}) {
  return Buffer.from(
    JSON.stringify({
      id: '11111111-2222-4333-8444-555555555555',
      type: 'media.deleted',
      source: 'media',
      occurredAt: '2026-12-10T08:00:00.000Z',
      version: 1,
      data: {
        mediaId: MEDIA,
        tenantId: null,
        mediaClass: 'USER_CONTENT',
        status: 'DELETED',
        lifecycle: 'PERMANENT',
        moderationStatus: 'NOT_REQUIRED',
        ownerType: 'account',
        ownerId: '7b1d6a52-0c4e-4b53-8f0a-9d2c1e3f4a5b',
        contentType: 'image/webp',
        createdBy: '7b1d6a52-0c4e-4b53-8f0a-9d2c1e3f4a5b',
        ...data,
      },
      ...overrides,
    }),
  );
}

function intake() {
  const forgotten: string[] = [];
  const principals = {
    forgetAvatarMedia: async (mediaId: string) => {
      forgotten.push(mediaId);
    },
  };
  const service = new MediaEventIntakeService(new NoneEventConsumer(), principals as never);
  return { service, forgotten };
}

describe('identity nhận sự kiện của media', () => {
  it('media bị xoá thì gỡ mã đó khỏi ảnh đại diện', async () => {
    const { service, forgotten } = intake();
    await service.handle(payload());
    expect(forgotten).toEqual([MEDIA]);
  });

  it('sự kiện media khác không đổi ảnh đại diện', async () => {
    const { service, forgotten } = intake();
    await service.handle(payload({ type: 'media.completed' }, { status: 'ACTIVE' }));
    expect(forgotten).toEqual([]);
  });

  it('sự kiện sai hợp đồng hay từ nguồn không nghe bị từ chối', async () => {
    const { service } = intake();
    await expect(service.handle(payload({}, { mediaId: 'not-a-uuid' }))).rejects.toThrow(
      InvalidEventError,
    );
    await expect(service.handle(payload({ source: 'payment' }))).rejects.toThrow(InvalidEventError);
  });
});
