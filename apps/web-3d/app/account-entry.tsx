'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useSelector } from 'react-redux';
import { identityApi } from '../src/net/identity-api.ts';
import { createIdentitySession } from '../src/net/identity-session.ts';
import { createInboxClient } from '../src/net/notification-inbox.ts';
import type { RootState } from '../src/state/store.ts';
import AccountPanel from '../src/ui/account-panel.tsx';
import InboxPanel from '../src/ui/inbox-panel.tsx';
import { useUiLocale } from '../src/ui/text/locale-provider.tsx';

export default function AccountEntry() {
  const { messages } = useUiLocale();
  const [session] = useState(createIdentitySession);
  const { checking, profile, retryAt, error } = useSyncExternalStore(
    session.subscribe,
    session.snapshot,
    session.serverSnapshot,
  );
  const subject = profile?.id;
  const desktopActive = useSelector((state: RootState) => {
    const { scene, session, seating } = state.shop;
    return Boolean(scene.seatReady && session && seating.seated === session.seatId);
  });
  const inbox = useMemo(
    () =>
      subject ? createInboxClient((operation) => session.authorized(subject, operation)) : null,
    [session, subject],
  );

  useEffect(() => session.restore(), [session]);

  useEffect(() => {
    if (retryAt === null) return;
    const timer = setTimeout(() => void session.refresh(), Math.max(0, retryAt - Date.now()));
    return () => clearTimeout(timer);
  }, [retryAt, session]);

  return (
    <AccountPanel
      desktopActive={desktopActive}
      checking={checking}
      account={
        profile
          ? { label: profile.displayName || profile.email || messages.account.signedIn }
          : null
      }
      sessionError={error}
      actions={{
        login: ({ email, password }) => session.login(email, password),
        register: ({ email, password, displayName }) =>
          identityApi.register(email, password, displayName),
        verify: ({ email, code }) => identityApi.verify(email, code),
        forgot: ({ email }) => identityApi.forgot(email),
        reset: ({ email, code, password }) => identityApi.reset(email, code, password),
      }}
      resend={identityApi.resend}
      logout={session.logout}
    >
      {inbox && <InboxPanel key={subject} client={inbox} />}
    </AccountPanel>
  );
}
