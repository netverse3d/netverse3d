import { assignedAvatarPreset, avatarPresetMediaId } from '@netverse/nest-kit';
import {
  isOwnUploadedAvatar,
  resolveAvatar,
} from '../../../../../src/modules/identity/domain/avatar';

const ACCOUNT_ID = '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e';
const UPLOAD = '11111111-1111-4111-8111-111111111111';
const PROVIDER = '22222222-2222-4222-8222-222222222222';

describe('ảnh đại diện theo thứ tự nguồn', () => {
  const none = {
    id: ACCOUNT_ID,
    avatarSource: null,
    avatarMediaId: null,
    providerAvatarMediaId: null,
  };

  it('chưa chọn và không có ảnh nhà cung cấp thì dùng ảnh vẽ sẵn gán theo id', () => {
    expect(resolveAvatar(none)).toEqual({
      source: 'PRESET',
      mediaId: avatarPresetMediaId(assignedAvatarPreset(ACCOUNT_ID)),
    });
    expect(resolveAvatar(none)).toEqual(resolveAvatar({ ...none }));
  });

  it('có ảnh Google hoặc GitHub thì thắng ảnh gán sẵn', () => {
    expect(resolveAvatar({ ...none, providerAvatarMediaId: PROVIDER })).toEqual({
      source: 'PROVIDER',
      mediaId: PROVIDER,
    });
  });

  it('ảnh người chơi tự chọn hoặc tự tải thắng ảnh nhà cung cấp', () => {
    const chosen = avatarPresetMediaId('preset-05');
    expect(
      resolveAvatar({
        ...none,
        avatarSource: 'PRESET',
        avatarMediaId: chosen,
        providerAvatarMediaId: PROVIDER,
      }),
    ).toEqual({ source: 'PRESET', mediaId: chosen });
    expect(
      resolveAvatar({
        ...none,
        avatarSource: 'UPLOAD',
        avatarMediaId: UPLOAD,
        providerAvatarMediaId: PROVIDER,
      }),
    ).toEqual({ source: 'UPLOAD', mediaId: UPLOAD });
  });
});

describe('chọn dùng ảnh nhà cung cấp', () => {
  it('đi theo ảnh nhà cung cấp mới nhất, mất ảnh thì về ảnh gán sẵn', () => {
    const state = {
      id: ACCOUNT_ID,
      avatarSource: 'PROVIDER' as const,
      avatarMediaId: null,
      providerAvatarMediaId: PROVIDER,
    };
    expect(resolveAvatar(state)).toEqual({ source: 'PROVIDER', mediaId: PROVIDER });
    expect(resolveAvatar({ ...state, providerAvatarMediaId: null }).source).toBe('PRESET');
  });
});

describe('ảnh tải lên được dùng làm ảnh đại diện', () => {
  const media = {
    id: UPLOAD,
    status: 'ACTIVE',
    purpose: 'AVATAR',
    mediaClass: 'USER_CONTENT',
    ownerType: 'account',
    ownerId: ACCOUNT_ID,
  };

  it('chỉ nhận ảnh đại diện đã xử lý xong của chính tài khoản', () => {
    expect(isOwnUploadedAvatar(media, ACCOUNT_ID)).toBe(true);
  });

  it.each([
    ['của người khác', { ownerId: '9f0a1b2c-3d4e-4f2b-8c1e-4d5a4b6c8d7e' }],
    ['chưa xử lý xong', { status: 'PENDING' }],
    ['không phải ảnh đại diện', { purpose: null }],
    ['asset hệ thống', { mediaClass: 'SYSTEM_ASSET' }],
    ['gắn với thứ khác', { ownerType: 'shop' }],
  ])('từ chối media %s', (_case, change) => {
    expect(isOwnUploadedAvatar({ ...media, ...change }, ACCOUNT_ID)).toBe(false);
  });
});
