'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { identityApi } from '../src/net/identity-api.ts';
import { createIdentitySession } from '../src/net/identity-session.ts';
import { createInboxClient } from '../src/net/notification-inbox.ts';
import type { AccountPanelProps } from '../src/ui/account-panel.tsx';
import type { HudInbox } from '../src/ui/player-hud.tsx';
import { useUiLocale } from '../src/ui/text/locale-provider.tsx';

export type AccountEntry = { account: AccountPanelProps; inbox: HudInbox | null };

export function useAccountEntry(): AccountEntry {
  const { messages } = useUiLocale();
  const [session] = useState(createIdentitySession);
  const { checking, profile, retryAt, error } = useSyncExternalStore(
    session.subscribe,
    session.snapshot,
    session.serverSnapshot,
  );
  const subject = profile?.id;
  const inbox = useMemo(
    () =>
      subject
        ? {
            subject,
            client: createInboxClient((operation) => session.authorized(subject, operation)),
          }
        : null,
    [session, subject],
  );

  useEffect(() => session.restore(), [session]);

  useEffect(() => {
    if (retryAt === null) return;
    const timer = setTimeout(() => void session.refresh(), Math.max(0, retryAt - Date.now()));
    return () => clearTimeout(timer);
  }, [retryAt, session]);

  return {
    inbox,
    account: {
      checking,
      account: profile
        ? { label: profile.displayName || profile.email || messages.account.signedIn }
        : null,
      sessionError: error,
      actions: {
        login: ({ email, password }) => session.login(email, password),
        register: ({ email, password, displayName }) =>
          identityApi.register(email, password, displayName),
        verify: ({ email, code }) => identityApi.verify(email, code),
        forgot: ({ email }) => identityApi.forgot(email),
        reset: ({ email, code, password }) => identityApi.reset(email, code, password),
      },
      resend: identityApi.resend,
      logout: session.logout,
    },
  };
}
