import {
  provisionShopDatabase,
  shopDatabaseUrl,
} from '../../../../src/infrastructure/prisma/database-ownership';

describe('hàng rào provision Shop trước khi mở kết nối', () => {
  it('chấp nhận đúng database riêng', () => {
    expect(shopDatabaseUrl('postgresql://shop:unused@localhost/shop').pathname).toBe('/shop');
  });

  it.each([
    'not-a-url',
    'postgresql://shop:unused@localhost/core',
    'postgresql://shop:unused@localhost/shop?dbname=core',
    'postgresql://shop:unused@localhost/shop?options=-csearch_path=core',
  ])('từ chối đích sai trước khi kết nối: %s', (url) => {
    expect(() => shopDatabaseUrl(url)).toThrow('DATABASE_URL');
  });

  it.each([
    'not-a-url',
    'postgresql://admin:unused@localhost/core',
    'postgresql://admin:unused@other/postgres',
    'postgresql://admin:unused@localhost:5433/postgres',
    'postgresql://admin:unused@localhost/postgres?host=other',
  ])('không cho provision qua kết nối quản trị khác đích: %s', async (adminUrl) => {
    await expect(
      provisionShopDatabase('postgresql://shop:unused@localhost/shop', adminUrl),
    ).rejects.toThrow('SHOP_ADMIN_DATABASE_URL');
  });
});
