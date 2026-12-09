'use client';

import { Alert, Avatar, Button, Dialog, PlayerName, Text, TextField } from '@netverse/ui/react';
import { useEffect, useState, type FormEvent } from 'react';
import type { UsernameAvailability } from '../types/username.ts';
import { suggestionCandidates, suggestUsername } from './username-check.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import { usernameErrorText, usernameMessage, useUsernameCheck } from './use-username-check.ts';
import styles from './onboarding.module.css';

const SUGGEST_DELAY_MS = 400;
const DISPLAY_NAME_MAX = 120;

type Props = {
  open: boolean;
  displayName: string | null;
  username: string | null;
  check: (username: string) => Promise<UsernameAvailability>;
  save: (names: { displayName: string; username: string | null }) => Promise<void>;
};

async function firstAvailable(
  candidates: string[],
  check: Props['check'],
  live: () => boolean,
): Promise<string | null> {
  for (const candidate of candidates) {
    if (!live()) return null;
    const result = await check(candidate).catch(() => null);
    if (result?.available) return result.username;
  }
  return null;
}

export default function Onboarding({ open, displayName, username: existing, check, save }: Props) {
  const { messages } = useUiLocale();
  const text = messages.onboarding;
  const [name, setName] = useState(displayName ?? '');
  const [nameError, setNameError] = useState('');
  const [edited, setEdited] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const username = useUsernameCheck(check);
  const { accept, change } = username;

  useEffect(() => {
    if (existing || edited) return;
    const candidates = suggestionCandidates(suggestUsername(name));
    if (candidates.length === 0) {
      change('');
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      void firstAvailable(candidates, check, () => live).then((found) => {
        if (live && found) accept(found);
      });
    }, SUGGEST_DELAY_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [name, existing, edited, check, accept, change]);

  const trimmed = name.trim();
  const handle = existing ?? (username.status.kind === 'available' ? username.status.username : '');
  const ready = trimmed !== '' && (existing !== null || username.status.kind === 'available');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (trimmed === '') {
      setNameError(text.nameRequired);
      return;
    }
    if (!ready) return;
    setPending(true);
    setError('');
    try {
      await save({ displayName: trimmed, username: existing ? null : handle });
    } catch (reason) {
      const code = reason instanceof Error ? reason.message : '';
      if (code === 'COMMON.VALIDATION') setNameError(text.nameInvalid);
      else if (code.startsWith('IDENTITY.USERNAME_'))
        username.setError(usernameErrorText(reason, messages));
      else setError(usernameErrorText(reason, messages));
    } finally {
      setPending(false);
    }
  }

  const failed = username.status.kind === 'invalid' || username.status.kind === 'unavailable';
  return (
    <Dialog
      open={open}
      dismissible={false}
      title={text.title}
      titleId="onboarding-title"
      titleLevel={1}
      busy={pending}
      data-onboarding
    >
      <form className={styles.form} onSubmit={submit} aria-busy={pending} noValidate>
        <Text variant="meta">{text.body}</Text>
        <TextField
          label={text.nameLabel}
          name="displayName"
          autoComplete="name"
          maxLength={DISPLAY_NAME_MAX}
          required
          value={name}
          readOnly={pending}
          state={nameError ? 'error' : 'idle'}
          message={nameError || text.nameHint}
          onChange={(event) => {
            setName(event.currentTarget.value);
            setNameError('');
          }}
          data-onboarding-name
          data-dialog-autofocus
        />
        {existing ? (
          <TextField
            label={messages.username.label}
            name="player-handle"
            value={existing}
            readOnly
            message={text.usernameKept}
            data-username-field
            data-username-status="current"
          />
        ) : (
          <TextField
            label={messages.username.label}
            name="player-handle"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={20}
            required
            value={username.value}
            readOnly={pending}
            state={failed ? 'error' : 'idle'}
            message={username.error || usernameMessage(username.status, messages.username)}
            aria-live="polite"
            onChange={(event) => {
              setEdited(true);
              username.change(event.currentTarget.value);
            }}
            data-username-field
            data-username-status={username.status.kind}
          />
        )}
        <div className={styles.preview} data-onboarding-preview>
          <Text variant="meta">{text.preview}</Text>
          <div className={styles.previewRow}>
            <Avatar label={trimmed || text.previewName} />
            <PlayerName
              size="lg"
              name={trimmed || text.previewName}
              handle={`@${handle || text.previewHandle}`}
            />
          </div>
        </div>
        {error && <Alert tone="error">{error}</Alert>}
        <Button
          type="submit"
          size="lg"
          block
          state={pending ? 'pending' : ready ? 'idle' : 'disabled'}
        >
          {pending ? messages.account.processing : text.enter}
        </Button>
      </form>
    </Dialog>
  );
}
