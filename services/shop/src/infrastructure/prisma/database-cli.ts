import { databaseCommandConfig } from '../../config/database-command-config';
import { provisionShopDatabase, verifyShopDatabase } from './database-ownership';

export async function databaseCommand(command: string | undefined): Promise<void> {
  const { databaseUrl, adminUrl, production } = databaseCommandConfig();
  if (command === 'verify') {
    await verifyShopDatabase(databaseUrl);
    console.log('Shop database ownership verified');
    return;
  }
  if (command === 'provision') {
    if (production) {
      throw new Error('Development provisioning is disabled in production');
    }
    if (!adminUrl)
      throw new Error('SHOP_ADMIN_DATABASE_URL is required for development provisioning');
    const result = await provisionShopDatabase(databaseUrl, adminUrl);
    console.log(`Shop database ${result}`);
    return;
  }
  throw new Error('Expected database command: provision or verify');
}

if (require.main === module) {
  void databaseCommand(process.argv[2]).catch((error: unknown) => {
    console.error(
      error instanceof Error && !('code' in error)
        ? error.message
        : 'Shop database operation failed; check connectivity and privileges without resetting data',
    );
    process.exitCode = 1;
  });
}
