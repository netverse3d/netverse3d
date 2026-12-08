import { databaseCommand } from '../../../src/infrastructure/prisma/database-cli';

afterEach(() => jest.restoreAllMocks());

describe('cấu hình lệnh database Shop', () => {
  it('thiếu URL runtime thì dừng trước khi mở kết nối', async () => {
    jest.replaceProperty(process, 'env', { NODE_ENV: 'test' });
    await expect(databaseCommand('verify')).rejects.toThrow('DATABASE_URL is required');
  });

  it('thiếu URL quản trị thì provision dừng trước khi mở kết nối', async () => {
    jest.replaceProperty(process, 'env', {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://shop:unused@localhost/shop',
    });
    await expect(databaseCommand('provision')).rejects.toThrow(
      'SHOP_ADMIN_DATABASE_URL is required',
    );
  });

  it('không cho dùng lệnh provision phát triển ở production', async () => {
    jest.replaceProperty(process, 'env', {
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://shop:unused@localhost/shop',
      SHOP_ADMIN_DATABASE_URL: 'postgresql://postgres:unused@localhost/postgres',
    });
    await expect(databaseCommand('provision')).rejects.toThrow('disabled in production');
  });
});
