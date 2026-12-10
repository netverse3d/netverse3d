'use client';

import { isClaimedKey } from '@netverse/ui/keys';
import {
  Chip,
  EdgePointer,
  HudFrame,
  HudZone,
  IconButton,
  NotificationBell,
  type HudZoneName,
  type HudZoneState,
} from '@netverse/ui/react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { appSettings } from '../settings/app-settings.ts';
import { HUD_SETTING_KEYS } from '../settings/catalog.ts';
import { NOTICE_SPECS } from '../state/notice-slice.ts';
import type { AppDispatch, RootState } from '../state/store.ts';
import type { InboxClient } from '../types/inbox.ts';
import type { AvatarStill, AvatarUrlSource } from '../types/player.ts';
import AccountPanel, { type AccountPanelProps } from './account-panel.tsx';
import ContextAction, { type ContextPeople } from './context-action.tsx';
import HudLauncher from './hud-launcher.tsx';
import {
  effectiveHudZones,
  isHudZoneAvailable,
  isHudZoneLocked,
  nextHudZoneState,
  sceneTap,
  type SceneTouch,
} from './hud-visibility.ts';
import {
  HUD_ZONE_NAMES,
  contextActionOf,
  escapeTarget,
  hasOpenOverlay,
  playerModeOf,
  zoneStates,
  type ZoneStates,
} from './hud-zones.ts';
import InboxPanel from './inbox-panel.tsx';
import { findRequested, type RoomPeer } from '../state/shop-slice.ts';
import { personIdentityOf } from './player-profile-view.ts';
import type { PersonActionId } from './person-actions.ts';
import PeopleDialog from './people-dialog.tsx';
import { usePlayerDirectory, type PlayerLookup } from './use-player-directory.ts';
import Notices from './notices.tsx';
import RentalConfirmation from './rental-confirmation.tsx';
import SettingsDialog from './settings-dialog.tsx';
import { settingText } from './settings-view.ts';
import SeatDesktop from './seat-desktop.tsx';
import StatusCard from './status-card.tsx';
import { useUiLocale } from './text/locale-provider.tsx';
import styles from './player-hud.module.css';

const SHORT_SCREEN = '(max-height: 499px)';

export type HudInbox = { subject: string; client: InboxClient };
export type HudPeople = {
  lookup: PlayerLookup | null;
  avatars: AvatarUrlSource | null;
  pick: (clientX: number, clientY: number) => string | null;
  portrait: (playerId: string, still: AvatarStill) => string | null;
  turntable: (playerId: string, frames: number, signal: AbortSignal) => Promise<string[] | null>;
};

export default function PlayerHud({
  scene,
  debug,
  account,
  inbox,
  people,
}: {
  scene: ReactNode;
  debug: ReactNode;
  account: AccountPanelProps;
  inbox: HudInbox | null;
  people: HudPeople;
}) {
  const { messages, format } = useUiLocale();
  const mode = useSelector((state: RootState) => playerModeOf(state.shop));
  const dispatch = useDispatch<AppDispatch>();
  const settings = useSelector(appSettings.selectSettingValues);
  const preferences = useMemo(
    () =>
      Object.fromEntries(
        HUD_ZONE_NAMES.map((zone) => [zone, settings[HUD_SETTING_KEYS[zone]]]),
      ) as ZoneStates,
    [settings],
  );
  const seated = mode === 'seated';
  const hasSession = seated || mode === 'interacting';
  const hasNearby = useSelector((state: RootState) => contextActionOf(state.shop) !== null);
  const notices = useSelector((state: RootState) => state.notices.queue);
  const hasErrors = notices.some((notice) => NOTICE_SPECS[notice.kind].tone === 'error');
  const [hidden, setHidden] = useState(false);
  const touch = useRef<SceneTouch | null>(null);
  const finding = useSelector((state: RootState) => state.shop.finding?.playerId ?? null);
  const nearbyPerson = useSelector((state: RootState) =>
    state.shop.nearbyAction?.label === 'interact' ? state.shop.nearbyAction.target : null,
  );
  const hasAction = hasNearby || finding !== null;
  const baseZones = zoneStates(mode, { action: hasAction });
  const visibility = useMemo(
    () => ({ preferences, hidden, hasAction, hasSession, hasErrors }),
    [preferences, hidden, hasAction, hasSession, hasErrors],
  );
  const zones = useMemo(() => effectiveHudZones(baseZones, visibility), [baseZones, visibility]);
  const [screenDismissed, setScreenDismissed] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const roster = useSelector((state: RootState) => state.shop.people);
  const directory = usePlayerDirectory(people.lookup);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [focus, setFocus] = useState<RoomPeer | null>(null);
  const closePeople = useCallback(() => {
    setPeopleOpen(false);
    setFocus(null);
  }, []);
  const signedIn = people.lookup !== null;
  useEffect(() => {
    if (signedIn && nearbyPerson) directory.load(nearbyPerson);
  }, [signedIn, nearbyPerson, directory]);
  useEffect(() => {
    if (signedIn && finding) directory.load(finding);
  }, [signedIn, finding, directory]);
  const nameOf = useCallback(
    (playerId: string) => {
      const peer = roster.find((person) => person.playerId === playerId);
      return personIdentityOf(
        { account: peer?.account ?? true },
        signedIn,
        directory.get(playerId),
        messages.people,
      ).name;
    },
    [roster, signedIn, directory, messages.people],
  );
  const contextPeople = useMemo<ContextPeople>(
    () => ({
      nameOf,
      run(playerId: string, action: PersonActionId) {
        const peer = roster.find((person) => person.playerId === playerId);
        if (action !== 'profile' || !peer) return;
        setFocus(peer);
        setPeopleOpen(true);
      },
    }),
    [nameOf, roster],
  );
  const findPerson = useCallback(
    (peer: RoomPeer) => {
      closePeople();
      dispatch(findRequested(peer.playerId));
    },
    [closePeople, dispatch],
  );
  const [signInRequest, setSignInRequest] = useState(0);
  const signInFromPeople = useCallback(() => {
    closePeople();
    setSignInRequest((count) => count + 1);
  }, [closePeople]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountTrigger, setAccountTrigger] = useState<HTMLDivElement | null>(null);
  const [unread, setUnread] = useState<number | null>(null);
  const closeInbox = useCallback(() => setInboxOpen(false), []);
  const closeSettings = useCallback(() => {
    const dialog = document.querySelector<HTMLDialogElement>('dialog[data-settings-dialog]');
    const focusLauncher = () => {
      document
        .querySelector<HTMLElement>(
          '[data-launcher="menu"], [data-launcher="settings"], [data-hud-control="launcher"]',
        )
        ?.focus();
    };
    if (dialog?.open) dialog.addEventListener('close', focusLauncher, { once: true });
    else focusLauncher();
    setSettingsOpen(false);
  }, []);

  useLayoutEffect(() => {
    setScreenDismissed(seated && window.matchMedia(SHORT_SCREEN).matches);
  }, [seated]);

  const sessionPreference = preferences['state-bar'];
  const lastSessionPreference = useRef(sessionPreference);
  useLayoutEffect(() => {
    if (lastSessionPreference.current === sessionPreference) return;
    lastSessionPreference.current = sessionPreference;
    setScreenDismissed(false);
  }, [sessionPreference]);

  useEffect(() => {
    if (inbox) return;
    setInboxOpen(false);
    setUnread(null);
  }, [inbox]);

  useEffect(() => {
    const minimizeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const target = escapeTarget({
        claimed: isClaimedKey(event),
        overlayOpen: hasOpenOverlay(document),
        zones,
      });
      if (target !== 'state-bar' || !seated || screenDismissed || zones['state-bar'] !== 'expanded')
        return;
      event.preventDefault();
      setScreenDismissed(true);
    };
    window.addEventListener('keydown', minimizeOnEscape);
    return () => window.removeEventListener('keydown', minimizeOnEscape);
  }, [zones, seated, screenDismissed]);

  const inboxLabel = unread
    ? format(messages.inbox.withUnread, { count: unread })
    : messages.inbox.title;

  const changeZone = (zone: HudZoneName, state: HudZoneState) => {
    dispatch(
      appSettings.slice.actions.settingChanged({ key: HUD_SETTING_KEYS[zone], value: state }),
    );
  };

  const zoneLabel = (zone: HudZoneName, state: HudZoneState) =>
    format(messages.hud.changeZone, {
      action: messages.hud.modes[state],
      zone: settingText(messages.settings, `settings.${HUD_SETTING_KEYS[zone]}.label`),
    });

  const zoneControl = (zone: HudZoneName) => {
    if (hidden || !isHudZoneAvailable(zone, baseZones, visibility)) return null;
    const next = nextHudZoneState(zones[zone], isHudZoneLocked(zone, visibility));
    return (
      <IconButton
        icon={next === 'expanded' ? 'restore' : next === 'compact' ? 'minimize' : 'close'}
        label={zoneLabel(zone, next)}
        surface="glass"
        onClick={() => changeZone(zone, next)}
        data-hud-control={zone}
      />
    );
  };

  const status = zones.status;
  const noticeMode = zones.notices;
  const desktopOpen = seated && zones['state-bar'] === 'expanded' && !screenDismissed;
  const sessionZone = hasSession && !desktopOpen ? 'compact' : zones['state-bar'];
  return (
    <>
      <HudFrame
        label={messages.hud.label}
        scene={scene}
        data-player-mode={mode}
        data-hud-hidden={hidden}
        onPointerDownCapture={(event) => {
          if (event.button !== 0 || !(event.target instanceof HTMLCanvasElement)) return;
          if (!event.isPrimary) {
            touch.current = null;
            return;
          }
          touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
        }}
        onPointerMoveCapture={(event) => {
          const down = touch.current;
          if (
            down?.id === event.pointerId &&
            (event.clientX !== down.x || event.clientY !== down.y)
          ) {
            down.moved = true;
          }
        }}
        onPointerUpCapture={(event) => {
          const down = touch.current;
          if (down?.id !== event.pointerId) return;
          touch.current = null;
          if (
            event.target instanceof HTMLCanvasElement &&
            sceneTap(down, event.pointerId, event.clientX, event.clientY)
          ) {
            const picked = people.pick(event.clientX, event.clientY);
            const peer = picked && roster.find((person) => person.playerId === picked);
            if (peer) {
              setFocus(peer);
              setPeopleOpen(true);
            } else if (hidden) {
              setHidden(false);
            }
          }
        }}
        onPointerCancelCapture={(event) => {
          if (touch.current?.id === event.pointerId) touch.current = null;
        }}
      >
        <HudZone
          zone="status"
          state={status === 'hidden' && !hidden ? 'compact' : status}
          data-visibility={status}
          className={styles.status}
        >
          <div className={styles.statusRow}>
            {status !== 'hidden' && (
              <StatusCard
                expand={
                  status === 'compact'
                    ? {
                        label: zoneLabel('status', 'expanded'),
                        onClick: () => changeZone('status', 'expanded'),
                      }
                    : undefined
                }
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
                <div ref={setAccountTrigger} />
              </StatusCard>
            )}
            {zoneControl('status')}
          </div>
          {status === 'expanded' && debug}
        </HudZone>
        <HudLauncher
          state={zones.launcher}
          hidden={hidden}
          control={zoneControl('launcher')}
          openInbox={inbox ? () => setInboxOpen(true) : undefined}
          openPeople={() => setPeopleOpen(true)}
          openSettings={() => setSettingsOpen(true)}
          hideAll={() => setHidden(true)}
        />
        <HudZone
          zone="notices"
          state={noticeMode === 'hidden' && !hidden ? 'compact' : noticeMode}
          data-visibility={noticeMode}
        >
          <Notices
            compact={noticeMode !== 'expanded'}
            errorsOnly={hidden || preferences.notices === 'hidden'}
          />
          {notices.length > 0 && !hidden && (
            <div className={styles.noticeControl}>{zoneControl('notices')}</div>
          )}
        </HudZone>
        <HudZone zone="context-action" state={zones['context-action']}>
          {finding && (
            <Chip
              tone="cyan"
              icon="locate"
              removeLabel={messages.people.stopFinding}
              onRemove={() => dispatch(findRequested(null))}
              data-finding={finding}
            >
              {format(messages.people.finding, { name: nameOf(finding) })}
            </Chip>
          )}
          <ContextAction people={contextPeople} />
          {zoneControl('context-action')}
        </HudZone>
        <HudZone zone="state-bar" state={sessionZone} data-visibility={zones['state-bar']}>
          {hasSession && (
            <SeatDesktop
              open={desktopOpen}
              onOpenChange={(open) => {
                setScreenDismissed(false);
                changeZone('state-bar', open ? 'expanded' : 'compact');
              }}
              allowExpand={seated && !hidden}
            />
          )}
        </HudZone>
        {finding && !hidden && (
          <FindPointer
            playerId={finding}
            label={format(messages.people.pointer, { name: nameOf(finding) })}
          />
        )}
      </HudFrame>
      <AccountPanel
        {...account}
        managing={accountOpen}
        onManage={setAccountOpen}
        triggerTarget={accountTrigger}
        signInRequest={signInRequest}
      />
      <SettingsDialog
        open={settingsOpen}
        onClose={closeSettings}
        onAccount={
          account.management
            ? () => {
                setSettingsOpen(false);
                setAccountOpen(true);
              }
            : undefined
        }
      />
      <RentalConfirmation />
      <PeopleDialog
        open={peopleOpen}
        people={roster}
        focus={focus}
        signedIn={signedIn}
        avatars={people.avatars}
        portraitOf={people.portrait}
        turntableOf={people.turntable}
        directory={directory}
        onFocus={setFocus}
        onFind={findPerson}
        onClose={closePeople}
        onSignIn={signInFromPeople}
      />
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

function FindPointer({ playerId, label }: { playerId: string; label: string }) {
  const bearing = useSelector((state: RootState) => state.shop.finding?.bearing ?? null);
  return bearing === null ? null : (
    <EdgePointer bearing={bearing} label={label} data-find-pointer={playerId} />
  );
}
