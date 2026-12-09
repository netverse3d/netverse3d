'use client';

import { useCallback, useEffect, useState } from 'react';
import type { UsernameAvailability } from '../types/username.ts';
import { fromAvailability, localCheck, type UsernameCheck } from './username-check.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import type { Messages } from './text/message-types.ts';

const CHECK_DELAY_MS = 400;

export function usernameErrorText(reason: unknown, { username: text, account }: Messages): string {
  const code = reason instanceof Error ? reason.message : '';
  if (Object.hasOwn(text.errors, code)) return text.errors[code as keyof typeof text.errors];
  if (Object.hasOwn(account.errors, code))
    return account.errors[code as keyof typeof account.errors];
  return account.errors['CLIENT.UNAVAILABLE'];
}

export function usernameMessage(status: UsernameCheck, text: Messages['username']): string {
  if (status.kind === 'invalid') return text.reasons.invalid;
  if (status.kind === 'checking') return text.checking;
  if (status.kind === 'available') return text.available;
  if (status.kind === 'unavailable') return text.reasons[status.reason];
  return text.hint;
}

function sameStatus(a: UsernameCheck, b: UsernameCheck): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function useUsernameCheck(
  check: (username: string) => Promise<UsernameAvailability>,
  current: string | null = null,
) {
  const { messages } = useUiLocale();
  const [value, setValue] = useState('');
  const [status, setStatus] = useState<UsernameCheck>({ kind: 'empty' });
  const [error, setError] = useState('');

  useEffect(() => {
    if (status.kind !== 'checking') return;
    let live = true;
    const timer = setTimeout(() => {
      check(status.username)
        .then((result) => {
          if (live) setStatus(fromAvailability(result));
        })
        .catch((reason: unknown) => {
          if (!live) return;
          setStatus({ kind: 'empty' });
          setError(usernameErrorText(reason, messages));
        });
    }, CHECK_DELAY_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [check, messages, status]);

  const change = useCallback(
    (next: string) => {
      setValue(next);
      setError('');
      const local = localCheck(next);
      setStatus((previous) => {
        const nextStatus: UsernameCheck =
          local.kind === 'checking' && local.username === current ? { kind: 'empty' } : local;
        return sameStatus(previous, nextStatus) ? previous : nextStatus;
      });
    },
    [current],
  );

  const accept = useCallback((username: string) => {
    setValue(username);
    setError('');
    setStatus({ kind: 'available', username });
  }, []);

  return { value, status, error, setError, change, accept };
}
