import {
  DEFAULT_PROVIDER_AVATAR_ORIGINS,
  isAllowedProviderAvatar,
} from '../../../../../src/modules/identity/domain/provider-avatar';

describe('ảnh nhà cung cấp chỉ tải từ tên miền ảnh của Google và GitHub', () => {
  it.each([
    'https://lh3.googleusercontent.com/a/ACg8ocK=s96-c',
    'https://avatars.githubusercontent.com/u/123?v=4',
  ])('nhận %s', (url) => {
    expect(isAllowedProviderAvatar(url, DEFAULT_PROVIDER_AVATAR_ORIGINS)).toBe(true);
  });

  it.each([
    ['http thường', 'http://avatars.githubusercontent.com/u/123'],
    ['tên miền giả dạng', 'https://avatars.githubusercontent.com.evil.test/u/1'],
    ['tên miền con lạ', 'https://evil.googleusercontent.com/a.png'],
    ['cổng khác', 'https://avatars.githubusercontent.com:8443/u/1'],
    ['có thông tin đăng nhập', 'https://user@avatars.githubusercontent.com/u/1'],
    ['Facebook', 'https://platform-lookaside.fbsbx.com/a.jpg'],
    ['địa chỉ nội bộ', 'http://169.254.169.254/latest/meta-data'],
    ['không phải URL', 'not a url'],
  ])('bỏ %s', (_case, url) => {
    expect(isAllowedProviderAvatar(url, DEFAULT_PROVIDER_AVATAR_ORIGINS)).toBe(false);
  });
});
