export type UsernameAvailability = {
  username: string;
  available: boolean;
  reason: 'invalid' | 'reserved' | 'taken' | 'held' | null;
};
