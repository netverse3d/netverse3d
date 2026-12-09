import 'reflect-metadata';
import { Logger, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { resolve } from 'node:path';
import { ConfigModule } from './config/config.module';
import { PrismaModule } from './infrastructure/prisma/prisma.module';
import { StorageModule } from './infrastructure/storage/storage.module';
import { loadPresetManifest } from './modules/media/domain/system-avatars';
import { MediaRepository } from './modules/media/repositories/media.repository';
import { SystemAvatarSeeder } from './modules/media/services/system-avatar-seeder';

@Module({
  imports: [ConfigModule, PrismaModule, StorageModule],
  providers: [MediaRepository, SystemAvatarSeeder],
})
class SeedModule {}

async function seedAvatarPresets(): Promise<void> {
  const logger = new Logger('AvatarPresetSeed');
  const dir = resolve(process.env.MEDIA_AVATAR_PRESETS_DIR ?? 'seed/avatars');
  const presets = loadPresetManifest(dir);
  const app = await NestFactory.createApplicationContext(SeedModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    await app.init();
    const report = await app.get(SystemAvatarSeeder).seed(presets);
    logger.log(`avatar presets from ${dir}: ${JSON.stringify(report)}`);
  } finally {
    await app.close();
  }
}

seedAvatarPresets().catch((error: unknown) => {
  new Logger('AvatarPresetSeed').error(error instanceof Error ? error.stack : String(error));
  process.exitCode = 1;
});
