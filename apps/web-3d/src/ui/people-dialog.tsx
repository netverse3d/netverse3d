'use client';

import {
  Avatar,
  Button,
  CharacterStage,
  Dialog,
  EmptyState,
  ListItem,
  PlayerCard,
  PlayerName,
  SearchField,
  SegmentedControl,
  Skeleton,
  Tabs,
  Text,
  Tile,
} from '@netverse/ui/react';
import type { ComponentProps } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { RoomPeer } from '../state/shop-slice.ts';
import { personActionsFor, type PersonActionId } from './person-actions.ts';
import { keepingOrder, shownPeople, type PeopleGroup } from './people-roster.ts';
import type { AvatarStill, AvatarUrlSource } from '../types/player.ts';
import {
  daysSinceJoined,
  initialsOf,
  joinedDateOf,
  personIdentityOf,
  profileViewOf,
} from './player-profile-view.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import { useAvatarUrl } from './use-avatar-url.ts';
import type { PlayerDirectory } from './use-player-directory.ts';
import styles from './people-dialog.module.css';

const TURNTABLE_FRAMES = 48;

export interface PeopleDialogProps {
  open: boolean;
  people: readonly RoomPeer[];
  focus: RoomPeer | null;
  signedIn: boolean;
  avatars?: AvatarUrlSource | null;
  directory: PlayerDirectory;
  portraitOf: (playerId: string, still: AvatarStill) => string | null;
  turntableOf: (playerId: string, frames: number, signal: AbortSignal) => Promise<string[] | null>;
  onFocus: (peer: RoomPeer | null) => void;
  onFind: (peer: RoomPeer) => void;
  onClose: () => void;
  onSignIn: () => void;
}

export default function PeopleDialog({
  open,
  people,
  focus,
  signedIn,
  avatars,
  directory,
  portraitOf,
  turntableOf,
  onFocus,
  onFind,
  onClose,
  onSignIn,
}: PeopleDialogProps) {
  const { messages, format, monthYear } = useUiLocale();
  const text = messages.people;
  const [portraits, setPortraits] = useState<{
    playerId: string;
    shots: Record<AvatarStill, string | null>;
  } | null>(null);
  const [guestFaces, setGuestFaces] = useState<Record<string, string | null>>({});
  const [turn, setTurn] = useState<{ playerId: string; frames: string[] } | null>(null);
  const focusId = open ? (focus?.playerId ?? null) : null;
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<PeopleGroup>('all');
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [listFocused, setListFocused] = useState(false);
  const [order, setOrder] = useState<readonly string[]>([]);
  const listRef = useRef<HTMLUListElement>(null);
  const returnTo = useRef<string | null>(null);

  useEffect(() => {
    if (!focusId) return;
    setPortraits({
      playerId: focusId,
      shots: {
        'full-body': portraitOf(focusId, 'full-body'),
        portrait: portraitOf(focusId, 'portrait'),
      },
    });
    const abort = new AbortController();
    turntableOf(focusId, TURNTABLE_FRAMES, abort.signal).then(
      (frames) => {
        if (frames && !abort.signal.aborted) setTurn({ playerId: focusId, frames });
      },
      () => undefined,
    );
    return () => abort.abort();
  }, [focusId, portraitOf, turntableOf]);

  useEffect(() => {
    if (!open) return;
    setGuestFaces((known) => {
      const next: Record<string, string | null> = {};
      for (const peer of people)
        if (!peer.account)
          next[peer.playerId] = known[peer.playerId] ?? portraitOf(peer.playerId, 'portrait');
      return next;
    });
  }, [open, people, portraitOf]);

  useEffect(() => {
    if (!open || !signedIn) return;
    const wanted = focus ? [focus] : people;
    for (const peer of wanted) if (peer.account) directory.load(peer.playerId);
  }, [open, signedIn, focus, people, directory]);

  const identityOf = (peer: RoomPeer) =>
    personIdentityOf(peer, signedIn, directory.get(peer.playerId), text);

  const statusOf = (peer: RoomPeer) => {
    const doing = peer.seatId
      ? format(text.seated, { seat: peer.seatId.replace(/^seat-/, '') })
      : text.standing;
    if (peer.distance === null) return doing;
    const where = peer.distance === 0 ? text.beside : format(text.away, { count: peer.distance });
    return `${doing} · ${where}`;
  };

  const runAction = (peer: RoomPeer, action: PersonActionId) => {
    setOpenRow(null);
    if (action === 'profile') {
      returnTo.current = peer.playerId;
      onFocus(peer);
    } else if (action === 'find') onFind(peer);
  };

  const sorted = shownPeople(
    people.map((peer) => {
      const identity = identityOf(peer);
      return {
        peer,
        name: identity.name,
        username: identity.profile?.username ?? null,
      };
    }),
    { query, group },
  );
  const holdOrder = openRow !== null || listFocused;
  const rows = holdOrder ? keepingOrder(sorted, order) : sorted;
  const rowIds = rows.map((row) => row.peer.playerId).join(' ');

  useEffect(() => {
    if (!holdOrder) setOrder(rowIds === '' ? [] : rowIds.split(' '));
  }, [holdOrder, rowIds]);

  useEffect(() => {
    if (open && !focus) return;
    setListFocused(false);
    setOpenRow(null);
  }, [open, focus]);

  useEffect(() => {
    if (focus || !returnTo.current) return;
    const row = [...(listRef.current?.querySelectorAll<HTMLElement>('[data-person]') ?? [])].find(
      (item) => item.dataset.person === returnTo.current,
    );
    row?.querySelector('button')?.focus();
    returnTo.current = null;
  }, [focus]);

  const controls = (
    <div className={styles.controls}>
      <SearchField
        caption="hidden"
        label={text.search}
        placeholder={text.searchPlaceholder}
        clearLabel={text.searchClear}
        value={query}
        onValueChange={setQuery}
        data-people-search
      />
      <SegmentedControl
        label={text.groups}
        value={group}
        onValueChange={(next) => setGroup(next as PeopleGroup)}
        options={[
          { value: 'all', label: text.groupAll },
          { value: 'accounts', label: text.groupAccounts },
          { value: 'guests', label: text.groupGuests },
        ]}
      />
    </div>
  );

  const list =
    people.length === 0 ? (
      <EmptyState icon="friends" title={text.empty} message={text.emptyHint} />
    ) : (
      <div className={styles.roster}>
        {controls}
        {rows.length === 0 ? (
          <EmptyState icon="search" title={text.noMatch} message={text.noMatchHint} />
        ) : (
          <ul
            ref={listRef}
            className={styles.list}
            data-people-list
            onFocus={() => setListFocused(true)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                setListFocused(false);
            }}
          >
            {rows.map(({ peer }) => {
              const { name, handle, profile } = identityOf(peer);
              return (
                <ListItem
                  key={peer.playerId}
                  data-person={peer.playerId}
                  data-distance={peer.distance ?? undefined}
                  actions={{
                    label: format(text.menu, { name }),
                    open: openRow === peer.playerId,
                    onOpenChange: (open) => setOpenRow(open ? peer.playerId : null),
                    items: personActionsFor({ account: peer.account, place: 'list' }).map(
                      (action) => ({
                        id: action.id,
                        icon: action.icon,
                        label: text.actions[action.id],
                        hint: action.enabled ? undefined : text.soonTag,
                        disabled: !action.enabled,
                        onSelect: () => runAction(peer, action.id),
                      }),
                    ),
                  }}
                >
                  <PersonAvatar
                    avatars={avatars}
                    mediaId={profile?.avatar.mediaId}
                    size={64}
                    fallback={peer.account ? null : (guestFaces[peer.playerId] ?? null)}
                    label={format(text.avatar, { name })}
                    initials={profile ? initialsOf(profile) : undefined}
                  />
                  <span className={styles.person}>
                    <PlayerName name={name} handle={handle} />
                    <Text as="span" variant="meta" data-person-status>
                      {statusOf(peer)}
                    </Text>
                  </span>
                </ListItem>
              );
            })}
          </ul>
        )}
      </div>
    );

  const profile = () => {
    if (!focus) return null;
    const lookup = directory.get(focus.playerId);
    const view = profileViewOf({ account: focus.account, signedIn, lookup });
    const shots = portraits?.playerId === focus.playerId ? portraits.shots : null;
    const frames = turn?.playerId === focus.playerId ? turn.frames : null;
    if (view.kind === 'ready' || view.kind === 'guest') {
      const profile = view.kind === 'ready' ? view.profile : null;
      const name = profile ? (profile.displayName ?? profile.username ?? text.player) : text.guest;
      const joined = profile && joinedDateOf(profile);
      const stageLabel = format(text.portrait, { name });
      const overview = (
        <div className={styles.overview}>
          <CharacterStage
            label={stageLabel}
            emptyLabel={text.stageEmpty}
            src={shots?.['full-body'] ?? null}
          />
          <div className={styles.summary}>
            {joined && (
              <Tile data-profile-fact="days">
                <Text variant="label">{text.daysLabel}</Text>
                <Text variant="value">
                  {format(text.daysValue, { count: daysSinceJoined(joined, new Date()) })}
                </Text>
              </Tile>
            )}
            <Tile data-profile-fact="here">
              <Text variant="label">{text.hereLabel}</Text>
              <Text variant="value">{text.hereValue}</Text>
            </Tile>
          </div>
        </div>
      );
      return (
        <div className={styles.profile} data-profile-state={view.kind}>
          <ProfileCard
            avatars={avatars}
            mediaId={profile?.avatar.mediaId}
            fallback={shots?.portrait ?? null}
            name={name}
            handle={profile ? (profile.username ? `@${profile.username}` : '') : text.guestHandle}
            avatarLabel={format(text.avatar, { name })}
            initials={profile ? initialsOf(profile) : undefined}
            facts={
              joined
                ? [
                    {
                      icon: 'calendar',
                      label: format(text.joined, { date: monthYear.format(joined) }),
                    },
                  ]
                : []
            }
            note={profile ? text.soon : text.guestNote}
            actions={
              profile && (
                <>
                  <Button size="sm" surface="glass" tone="cyan" icon="chat" disabled>
                    {text.chat}
                  </Button>
                  <Button size="sm" surface="glass" tone="neutral" icon="userPlus" disabled>
                    {text.befriend}
                  </Button>
                </>
              )
            }
          />
          <Tabs
            label={text.sections}
            items={[
              { value: 'overview', label: text.overview, content: overview },
              {
                value: 'character',
                label: text.character,
                content: (
                  <CharacterStage
                    size="lg"
                    className={styles.stage}
                    label={stageLabel}
                    emptyLabel={text.stageEmpty}
                    src={shots?.['full-body'] ?? null}
                    pedestal={frames !== null}
                    turn={
                      frames && {
                        frames,
                        label: text.turn,
                        hint: text.turnHint,
                        playLabel: text.turnPlay,
                        pauseLabel: text.turnPause,
                        resetLabel: text.turnReset,
                      }
                    }
                  />
                ),
              },
            ]}
          />
        </div>
      );
    }
    if (view.kind === 'loading') {
      return (
        <div className={styles.loading} data-profile-state="loading" aria-busy="true">
          <Text variant="meta" role="status">
            {text.loading}
          </Text>
          <Skeleton />
        </div>
      );
    }
    const states: Record<
      'signed-out' | 'locked' | 'missing' | 'error',
      Pick<ComponentProps<typeof EmptyState>, 'icon' | 'tone' | 'title' | 'message' | 'action'>
    > = {
      'signed-out': {
        icon: 'signIn',
        tone: 'cyan',
        title: text.signedOutTitle,
        message: text.signedOut,
        action: (
          <Button size="sm" surface="neon" tone="cyan" duo="magenta" onClick={onSignIn}>
            {messages.account.actions.login}
          </Button>
        ),
      },
      locked: { icon: 'prohibit', tone: 'danger', title: text.lockedTitle, message: text.locked },
      missing: { icon: 'search', tone: 'warning', title: text.missingTitle, message: text.missing },
      error: {
        icon: 'alert',
        tone: 'warning',
        title: text.failedTitle,
        message: text.failed,
        action: (
          <Button
            size="sm"
            surface="glass"
            tone="neutral"
            onClick={() => directory.load(focus.playerId, true)}
          >
            {text.retry}
          </Button>
        ),
      },
    };
    const state = states[view.kind];
    return (
      <EmptyState
        data-profile-state={view.kind}
        role={view.kind === 'locked' || view.kind === 'error' ? 'alert' : 'status'}
        {...state}
      />
    );
  };

  return (
    <Dialog
      open={open}
      size={focus ? 'xl' : 'lg'}
      step={focus ? 'profile' : 'list'}
      title={focus ? text.profileTitle : text.title}
      subtitle={
        focus ? (
          text.profileSubtitle
        ) : people.length > 0 ? (
          <span role="status">{format(text.count, { count: people.length })}</span>
        ) : undefined
      }
      titleId="people-title"
      closeLabel={text.close}
      onClose={onClose}
      actions={
        focus ? (
          <Button surface="glass" tone="neutral" onClick={() => onFocus(null)}>
            {text.back}
          </Button>
        ) : undefined
      }
      data-people-dialog
    >
      {focus ? profile() : list}
    </Dialog>
  );
}

type AvatarSource = {
  avatars: AvatarUrlSource | null | undefined;
  mediaId: string | undefined;
  fallback: string | null;
};

function PersonAvatar({
  avatars,
  mediaId,
  fallback,
  size,
  label,
  initials,
}: AvatarSource & { size: 64 | 256; label: string; initials?: string }) {
  const { url, loading } = useAvatarUrl(avatars, mediaId, size);
  return (
    <Avatar
      size={size === 64 ? 'sm' : 'lg'}
      label={label}
      src={url ?? fallback}
      loading={loading}
      initials={initials}
    />
  );
}

function ProfileCard({
  avatars,
  mediaId,
  fallback,
  avatarLabel,
  initials,
  ...card
}: AvatarSource &
  Omit<ComponentProps<typeof PlayerCard>, 'avatar'> & { avatarLabel: string; initials?: string }) {
  const { url, loading } = useAvatarUrl(avatars, mediaId, 256);
  return (
    <PlayerCard
      {...card}
      avatar={{ label: avatarLabel, src: url ?? fallback, loading, initials }}
    />
  );
}
