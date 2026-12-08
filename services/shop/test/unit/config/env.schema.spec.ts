import { AppConfig } from '../../../src/config/app-config';
import { parseEnv } from '../../../src/config/env.schema';

const valid = {
  DATABASE_URL: 'postgresql://shop:unused@localhost/shop',
  AUTH_JWKS_URL: 'http://localhost/jwks.json',
  AUTH_ISSUER: 'issuer',
  AUTH_AUDIENCE: 'audience',
};

describe('cấu hình Shop', () => {
  it('nhận cấu hình tối thiểu và tắt worker nghiệp vụ', () => {
    const config = new AppConfig(parseEnv(valid));
    expect(config.service.name).toBe('shop');
    expect(config.http.port).toBe(3000);
    expect(config.jobs.enabled).toBe(false);
  });

  it.each(['DATABASE_URL', 'AUTH_JWKS_URL', 'AUTH_ISSUER', 'AUTH_AUDIENCE'])(
    'từ chối cấu hình thiếu %s',
    (name) => expect(() => parseEnv({ ...valid, [name]: undefined })).toThrow(name),
  );

  it.each([
    'postgresql://shop:private-value@localhost/core',
    'https://shop:private-value@localhost/shop',
    'postgresql://localhost/shop',
    'postgresql://shop:private-value@localhost/shop?host=other',
    'postgresql://shop:private-value@localhost/shop#other',
  ])('từ chối database không riêng hoặc tham số đổi đích: %s', (databaseUrl) => {
    expect(() => parseEnv({ ...valid, DATABASE_URL: databaseUrl })).toThrow('DATABASE_URL');
    expect(() => parseEnv({ ...valid, DATABASE_URL: databaseUrl })).not.toThrow('private-value');
  });

  it('báo sai định dạng mà không đưa giá trị bí mật vào lỗi', () => {
    expect(() => parseEnv({ ...valid, AUTH_JWKS_URL: 'private-value' })).toThrow('AUTH_JWKS_URL');
    expect(() => parseEnv({ ...valid, AUTH_JWKS_URL: 'private-value' })).not.toThrow(
      'private-value',
    );
  });

  it('production từ chối mật khẩu mẫu và thiếu broker', () => {
    expect(() => parseEnv({ ...valid, NODE_ENV: 'production' })).toThrow('KAFKA_BROKERS');
    expect(() =>
      parseEnv({
        ...valid,
        NODE_ENV: 'production',
        KAFKA_BROKERS: 'kafka:9092',
        DATABASE_URL: 'postgresql://shop:change-me@localhost/shop',
      }),
    ).toThrow('DATABASE_URL');
  });

  it('production tắt Swagger dù cấu hình yêu cầu bật', () => {
    expect(
      new AppConfig(
        parseEnv({
          ...valid,
          NODE_ENV: 'production',
          KAFKA_BROKERS: 'kafka:9092',
          DATABASE_URL: 'postgresql://shop:q7v9n2m4r6s8@localhost/shop',
          SWAGGER_ENABLED: 'true',
        }),
      ).swagger.enabled,
    ).toBe(false);
  });
});
