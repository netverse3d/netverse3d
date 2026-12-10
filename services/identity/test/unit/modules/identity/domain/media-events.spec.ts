import { deletedMediaOf } from '../../../../../src/modules/identity/domain/media-events';

const MEDIA = '5e8d1c2a-3b4f-4a6e-9c7d-8f0a1b2c3d4e';

function envelope(overrides: Record<string, unknown> = {}) {
  return {
    id: '11111111-2222-4333-8444-555555555555',
    type: 'media.deleted',
    source: 'media',
    occurredAt: '2026-12-10T08:00:00.000Z',
    version: 1,
    data: { mediaId: MEDIA },
    ...overrides,
  };
}

describe('sự kiện media mà identity quan tâm', () => {
  it('media bị xoá hẳn thì trả mã media đó', () => {
    expect(deletedMediaOf(envelope())).toBe(MEDIA);
  });

  it('loại sự kiện khác hay nguồn khác thì bỏ qua', () => {
    expect(deletedMediaOf(envelope({ type: 'media.completed' }))).toBeNull();
    expect(deletedMediaOf(envelope({ source: 'identity' }))).toBeNull();
  });
});
