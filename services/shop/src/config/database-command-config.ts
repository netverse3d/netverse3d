import { config as loadDotEnv } from 'dotenv';

export function databaseCommandConfig() {
  loadDotEnv({ quiet: true });
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  return {
    databaseUrl,
    adminUrl: process.env.SHOP_ADMIN_DATABASE_URL,
    production: process.env.NODE_ENV === 'production',
  };
}
