'use client';

import { Alert, Button, Text, TextField } from '@netverse/ui/react';
import { useState, type FormEvent } from 'react';
import type { UsernameAvailability } from '../types/username.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import { usernameErrorText, usernameMessage, useUsernameCheck } from './use-username-check.ts';
import styles from './username-form.module.css';

type Props = {
  current: string;
  lockedUntil?: string;
  check: (username: string) => Promise<UsernameAvailability>;
  save: (username: string) => Promise<void>;
};

export default function UsernameForm({ current, lockedUntil, check, save }: Props) {
  const { messages } = useUiLocale();
  const text = messages.username;
  const username = useUsernameCheck(check, current);
  const [pending, setPending] = useState(false);
  const locked = Boolean(lockedUntil);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked || pending || username.status.kind !== 'available') return;
    setPending(true);
    username.setError('');
    try {
      await save(username.status.username);
    } catch (reason) {
      username.setError(usernameErrorText(reason, messages));
    } finally {
      setPending(false);
    }
  }

  const failed = username.status.kind === 'invalid' || username.status.kind === 'unavailable';
  return (
    <form className={styles.form} onSubmit={submit} aria-busy={pending}>
      {lockedUntil && (
        <Text variant="meta" data-username-locked>
          {lockedUntil}
        </Text>
      )}
      <TextField
        label={text.label}
        name="player-handle"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={20}
        required
        value={username.value}
        placeholder={current}
        readOnly={pending}
        state={locked ? 'disabled' : failed ? 'error' : 'idle'}
        message={locked ? undefined : usernameMessage(username.status, text)}
        aria-live="polite"
        onChange={(event) => username.change(event.currentTarget.value)}
        data-username-field
        data-dialog-autofocus={!locked || undefined}
        data-username-status={locked ? 'locked' : username.status.kind}
      />
      {username.error && <Alert tone="error">{username.error}</Alert>}
      <Button
        type="submit"
        size="lg"
        block
        state={
          pending
            ? 'pending'
            : !locked && username.status.kind === 'available'
              ? 'idle'
              : 'disabled'
        }
      >
        {pending ? messages.account.processing : text.save}
      </Button>
    </form>
  );
}
