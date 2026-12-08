'use client';

import { isClaimedKey } from '@netverse/ui/keys';
import { HudFrame, HudZone, IconButton, NotificationBell } from '@netverse/ui/react';
import { useCallback, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../state/store.ts';
import type { InboxClient } from '../types/inbox.ts';
import AccountPanel, { type AccountPanelProps } from './account-panel.tsx';
import ContextAction from './context-action.tsx';
import {
  contextActionOf,
  escapeTarget,
  hasOpenOverlay,
  playerModeOf,
  zoneStates,
} from './hud-zones.ts';
import InboxPanel from './inbox-panel.tsx';
import Notices from './notices.tsx';
import PwaActions from './pwa-actions.tsx';
import RentalConfirmation from './rental-confirmation.tsx';
import SettingsDialog from './settings-dialog.tsx';
import SeatDesktop from './seat-desktop.tsx';
import StatusCard from './status-card.tsx';
import { useUiLocale } from './text/locale-provider.tsx';
import styles from './player-hud.module.css';

const SHORT_SCREEN = '(max-height: 499px)';

export type HudInbox = { subject: string; client: InboxClient };

export default function PlayerHud({
  scene,
  debug,
  account,
  inbox,
}: {
  scene: ReactNode;
  debug: ReactNode;
  account: AccountPanelProps;
  inbox: HudInbox | null;
}) {
  const { messages, format } = useUiLocale();
  const mode = useSelector((state: RootState) => playerModeOf(state.shop));
  const action = useSelector((state: RootState) => contextActionOf(state.shop) !== null);
  const zones = zoneStates(mode, { action });
  const seated = mode === 'seated';
  const [screenOpen, setScreenOpen] = useState(true);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [unread, setUnread] = useState<number | null>(null);
  const closeInbox = useCallback(() => setInboxOpen(false), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  useLayoutEffect(() => {
    if (seated) setScreenOpen(!window.matchMedia(SHORT_SCREEN).matches);
  }, [seated]);

  useEffect(() => {
    if (inbox) return;
    setInboxOpen(false);
    setUnread(null);
  }, [inbox]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const target = escapeTarget({
        claimed: isClaimedKey(event),
        overlayOpen: hasOpenOverlay(document),
        zones,
      });
      if (target !== 'state-bar' || !seated || !screenOpen) return;
      event.preventDefault();
      setScreenOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zones, seated, screenOpen]);

  const inboxLabel = unread
    ? format(messages.inbox.withUnread, { count: unread })
    : messages.inbox.title;

  return (
    <>
      <HudFrame label={messages.hud.label} scene={scene} data-player-mode={mode}>
        <HudZone zone="status" state={zones.status} className={styles.status}>
          <StatusCard
            bell={
              inbox && (
                <NotificationBell
                  count={unread ?? 0}
                  label={inboxLabel}
                  aria-haspopup="dialog"
                  onClick={() => setInboxOpen(true)}
                />
              )
            }
          >
            <AccountPanel {...account} />
          </StatusCard>
          {debug}
        </HudZone>
        <HudZone zone="launcher" state={zones.launcher}>
          {inbox && (
            <IconButton
              icon="mail"
              label={messages.launcher.inbox}
              shape="bevel-all"
              cut="md"
              aria-haspopup="dialog"
              onClick={() => setInboxOpen(true)}
              data-launcher="inbox"
            />
          )}
          <IconButton
            icon="gear"
            label={messages.launcher.settings}
            shape="bevel-all"
            cut="md"
            aria-haspopup="dialog"
            onClick={() => setSettingsOpen(true)}
            data-launcher="settings"
          />
          <PwaActions />
        </HudZone>
        <HudZone zone="notices" state={zones.notices}>
          <Notices />
        </HudZone>
        <HudZone zone="context-action" state={zones['context-action']}>
          <ContextAction />
        </HudZone>
        <HudZone zone="state-bar" state={zones['state-bar']}>
          {seated && <SeatDesktop open={screenOpen} onOpenChange={setScreenOpen} />}
          {mode === 'interacting' && <SeatDesktop open={false} onOpenChange={setScreenOpen} />}
        </HudZone>
      </HudFrame>
      <SettingsDialog open={settingsOpen} onClose={closeSettings} />
      <RentalConfirmation />
      {inbox && (
        <InboxPanel
          key={inbox.subject}
          client={inbox.client}
          open={inboxOpen}
          onClose={closeInbox}
          onUnreadChange={setUnread}
        />
      )}
    </>
  );
}
