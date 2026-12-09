'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import type { ProfileLookup } from '../types/player.ts';

export type PlayerLookup = (player: string) => Promise<ProfileLookup>;

export interface PlayerDirectory {
  get(playerId: string): ProfileLookup | undefined;
  load(playerId: string, retry?: boolean): void;
  readonly revision: number;
}

export function usePlayerDirectory(lookup: PlayerLookup | null): PlayerDirectory {
  const results = useRef(new Map<string, ProfileLookup>());
  const pending = useRef(new Set<string>());
  const current = useRef(lookup);
  const [revision, changed] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    current.current = lookup;
    results.current = new Map();
    pending.current = new Set();
    changed();
  }, [lookup]);

  const load = useCallback(
    (playerId: string, retry = false) => {
      if (!lookup || pending.current.has(playerId)) return;
      if (results.current.has(playerId)) {
        if (!retry) return;
        results.current.delete(playerId);
        changed();
      }
      pending.current.add(playerId);
      lookup(playerId)
        .catch((): ProfileLookup => ({ error: 'failed' }))
        .then((result) => {
          if (current.current !== lookup) return;
          pending.current.delete(playerId);
          results.current.set(playerId, result);
          changed();
        });
    },
    [lookup],
  );

  return useMemo(
    () => ({ get: (playerId: string) => results.current.get(playerId), load, revision }),
    [load, revision],
  );
}
