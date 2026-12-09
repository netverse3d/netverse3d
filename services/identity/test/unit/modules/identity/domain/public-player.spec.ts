import { assignedAvatarPreset, avatarPresetMediaId } from '@netverse/nest-kit';
import { playerKey, publicPlayer } from '../../../../../src/modules/identity/domain/public-player';

const ACCOUNT_ID = '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e';

describe('tra hồ sơ công khai', () => {
  it('nhận id tài khoản dạng UUID, không phân biệt hoa thường', () => {
    expect(playerKey(ACCOUNT_ID.toUpperCase())).toEqual({ id: ACCOUNT_ID });
  });

  it('nhận username và chuẩn hoá về chữ thường', () => {
    expect(playerKey('  NguoiChoi.Thu ')).toEqual({ username: 'nguoichoi.thu' });
  });

  it.each([
    ['rỗng', ''],
    ['username sai quy tắc', '1abc'],
    ['vé khách trong room', 'guest-ab12cd34'],
    ['UUID thiếu khúc', '3f2b8c1e-4d5a-4b6c-8d7e'],
  ])('không tra với khoá %s', (_case, raw) => {
    expect(playerKey(raw)).toBeNull();
  });
});

describe('hồ sơ công khai chỉ gồm trường được phép', () => {
  const row = {
    id: ACCOUNT_ID,
    username: 'nguoichoi',
    displayName: 'Người chơi',
    avatarUrl: 'https://cdn.example.test/a.png',
    avatarSource: null,
    avatarMediaId: null,
    providerAvatarMediaId: null,
    status: 'ACTIVE' as const,
    createdAt: new Date('2026-11-03T23:45:12.345Z'),
    email: 'private@example.test',
    lockedUntil: new Date(Date.now() + 60_000),
    failedLogins: 3,
  };

  it('trả đúng năm trường công khai, ảnh chỉ là mã media, ngày tham gia chỉ tới ngày', () => {
    const result = publicPlayer(row);
    expect(JSON.stringify(result)).not.toContain('cdn.example.test');
    expect(result).toEqual({
      kind: 'profile',
      profile: {
        id: ACCOUNT_ID,
        username: 'nguoichoi',
        displayName: 'Người chơi',
        avatar: {
          source: 'PRESET',
          mediaId: avatarPresetMediaId(assignedAvatarPreset(ACCOUNT_ID)),
        },
        joinedOn: '2026-11-03',
      },
    });
    expect(Object.keys(result.kind === 'profile' ? result.profile : {}).sort()).toEqual([
      'avatar',
      'displayName',
      'id',
      'joinedOn',
      'username',
    ]);
  });

  it('tài khoản bị quản trị khoá chỉ báo bị khoá', () => {
    expect(publicPlayer({ ...row, status: 'SUSPENDED' })).toEqual({ kind: 'locked' });
  });

  it('khoá đăng nhập tạm vì sai mật khẩu không bị coi là tài khoản bị khoá', () => {
    expect(publicPlayer(row).kind).toBe('profile');
  });
});
