import { databaseCommand } from '../src/infrastructure/prisma/database-cli';

void databaseCommand('provision').catch((error: unknown) => {
  console.error(
    error instanceof Error && !('code' in error)
      ? error.message
      : 'Shop database provisioning failed; reconcile connectivity and privileges',
  );
  process.exitCode = 1;
});
