'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AvatarUrls } from '../src/net/avatar-urls.ts';
import { identityApi, type OAuthProvider } from '../src/net/identity-api.ts';
import { createIdentitySession } from '../src/net/identity-session.ts';
import { openOAuth, redirectToOAuth, takeOAuthCallback } from '../src/net/oauth-navigation.ts';
import { createInboxClient } from '../src/net/notification-inbox.ts';
import { mediaApi } from '../src/net/media-api.ts';
import { lookupPublicPlayer } from '../src/net/public-player.ts';
import type { AccountPanelProps } from '../src/ui/account-panel.tsx';
import Onboarding from '../src/ui/onboarding.tsx';
import type { HudInbox } from '../src/ui/player-hud.tsx';
import type { PlayerLookup } from '../src/ui/use-player-directory.ts';
import { useUiLocale } from '../src/ui/text/locale-provider.tsx';

export type AccountEntry = {
  account: AccountPanelProps;
  inbox: HudInbox | null;
  players: PlayerLookup | null;
  avatars: AvatarUrls | null;
  onboarding: ReactNode;
};

export function useAccountEntry(): AccountEntry {
  const { messages } = useUiLocale();
  const [session] = useState(createIdentitySession);
  const [oauthProviders, setOAuthProviders] = useState<OAuthProvider[]>([]);
  const [oauthState, setOAuthState] = useState<string | null>(null);
  const [oauthStatus, setOAuthStatus] = useState<'working' | 'cancelled' | 'linked' | null>(null);
  const [oauthError, setOAuthError] = useState<string | null>(null);
  const callbackRead = useRef(false);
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

  const avatars = useMemo(
    () =>
      subject
        ? new AvatarUrls((mediaIds, size) =>
            session.authorized(subject, (token) => mediaApi.avatarUrls(token, mediaIds, size)),
          )
        : null,
    [session, subject],
  );

  const players = useMemo<PlayerLookup | null>(
    () =>
      subject
        ? (player) =>
            lookupPublicPlayer(() =>
              session.authorized(subject, (token) => identityApi.publicPlayer(token, player)),
            )
        : null,
    [session, subject],
  );

  const usernameActions = useMemo(
    () =>
      subject
        ? {
            check: (username: string) =>
              session.authorized(subject, (token) =>
                identityApi.usernameAvailability(token, username),
              ),
            save: async (username: string) => {
              const next = await session.authorized(subject, (token) =>
                identityApi.setUsername(token, username),
              );
              session.profileChanged(next);
            },
            onboard: async ({
              displayName,
              username,
            }: {
              displayName: string;
              username: string | null;
            }) => {
              let next = await session.authorized(subject, (token) =>
                identityApi.setDisplayName(token, displayName),
              );
              if (username) {
                next = await session.authorized(subject, (token) =>
                  identityApi.setUsername(token, username),
                );
              }
              session.profileChanged(next);
            },
          }
        : null,
    [session, subject],
  );

  useEffect(() => {
    if (callbackRead.current) return;
    callbackRead.current = true;
    identityApi
      .oauthProviders()
      .then(({ providers }) => setOAuthProviders(providers))
      .catch(() => undefined);
    let callback: ReturnType<typeof takeOAuthCallback>;
    try {
      callback = takeOAuthCallback();
    } catch (reason) {
      setOAuthError(reason instanceof Error ? reason.message : 'CLIENT.UNAVAILABLE');
      session.restore();
      return;
    }
    if (!callback || callback === 'cancelled') {
      if (callback === 'cancelled') setOAuthStatus('cancelled');
      session.restore();
      return;
    }

    setOAuthStatus('working');
    void session
      .oauthSignIn(() => identityApi.oauthComplete(callback.state, callback.credential))
      .then((result) => {
        if (result?.status === 'confirmation-required') setOAuthState(callback.state);
        if (result?.status === 'linked') setOAuthStatus('linked');
        if (result?.status !== 'signed-in') session.restore();
      })
      .catch((reason: unknown) => {
        setOAuthError(reason instanceof Error ? reason.message : 'CLIENT.UNAVAILABLE');
        session.restore();
      })
      .finally(() => setOAuthStatus((current) => (current === 'working' ? null : current)));
  }, [session]);

  useEffect(() => {
    if (retryAt === null) return;
    const timer = setTimeout(() => void session.refresh(), Math.max(0, retryAt - Date.now()));
    return () => clearTimeout(timer);
  }, [retryAt, session]);

  return {
    inbox,
    players,
    avatars,
    onboarding: profile &&
      usernameActions &&
      (!profile.username || !profile.displayName?.trim()) && (
        <Onboarding
          key={subject}
          open
          displayName={profile.displayName}
          username={profile.username}
          check={usernameActions.check}
          save={usernameActions.onboard}
        />
      ),
    account: {
      checking,
      account: profile
        ? {
            name: profile.displayName || profile.email || messages.account.signedIn,
            username: profile.username,
            usernameChangeableAt: profile.usernameChangeableAt,
          }
        : null,
      username: usernameActions,
      sessionError: error,
      actions: {
        login: ({ email, password }) => session.login(email, password),
        register: ({ email, password }) => identityApi.register(email, password),
        verify: ({ email, code }) => identityApi.verify(email, code),
        forgot: ({ email }) => identityApi.forgot(email),
        reset: async ({ email, code, password }) => {
          await identityApi.reset(email, code, password);
          if (profile?.email?.toLowerCase() === email.toLowerCase()) await session.logout();
        },
      },
      management: profile && {
        profile,
        providers: oauthProviders,
        list: () => session.authorized(profile.id, identityApi.linkedProviders),
        link: async (provider) => {
          const { url } = await session.authorizedBrowser(profile.id, (token, csrf) =>
            identityApi.oauthLink(provider, token, csrf),
          );
          redirectToOAuth(provider, url);
        },
        unlink: (provider) =>
          session.authorized(profile.id, (token) => identityApi.unlinkProvider(token, provider)),
        requestEmail: (email) =>
          session.authorized(profile.id, (token) => identityApi.requestEmail(token, email)),
        verifyEmail: async (email, code) => {
          await session.authorized(profile.id, (token) =>
            identityApi.verifyEmailChange(token, email, code),
          );
          await session.refresh();
        },
        requestPassword: () => session.authorized(profile.id, identityApi.requestPasswordSetup),
        savePassword: async ({ password, newPassword, code }) => {
          await session.authorized(profile.id, (token) =>
            profile.hasPassword
              ? identityApi.changePassword(token, password, newPassword)
              : identityApi.setupPassword(token, code, newPassword),
          );
          await session.logout();
        },
        avatar: avatars
          ? {
              urls: avatars,
              presets: async () =>
                (await session.authorized(profile.id, identityApi.avatarPresets)).presets,
              choose: async (choice) => {
                const next = await session.authorized(profile.id, (token) =>
                  identityApi.setAvatar(token, choice),
                );
                session.profileChanged(next);
              },
              upload: async (image) => {
                const { id } = await session.authorized(profile.id, (token) =>
                  mediaApi.uploadAvatar(token, image),
                );
                const next = await session.authorized(profile.id, (token) =>
                  identityApi.setAvatar(token, { source: 'UPLOAD', mediaId: id }),
                );
                session.profileChanged(next);
              },
            }
          : undefined,
      },
      oauth: {
        providers: oauthProviders,
        state: oauthState,
        status: oauthStatus,
        error: oauthError,
        start: (provider) => openOAuth(provider),
        dismiss: () => {
          setOAuthState(null);
          setOAuthError(null);
          setOAuthStatus(null);
        },
        sendCode: (state) => identityApi.oauthCode(state),
        confirm: async (state, proof) => {
          const result = await session.oauthSignIn(() => identityApi.oauthConfirm(state, proof));
          if (result?.status === 'signed-in') setOAuthState(null);
        },
      },
      resend: identityApi.resend,
      logout: session.logout,
    },
  };
}
