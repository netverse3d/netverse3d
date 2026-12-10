const ACCOUNT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isAccountPlayerId(playerId: string): boolean {
  return ACCOUNT_ID.test(playerId);
}
