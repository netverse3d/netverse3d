'use client';

import {
  Button,
  CharacterStage,
  Dialog,
  EmptyState,
  ListItem,
  PlayerCard,
  PlayerName,
  Skeleton,
  Tabs,
  Text,
  Tile,
} from '@netverse/ui/react';
import type { ComponentProps } from 'react';
import { useEffect, useState } from 'react';
import type { RoomPeer } from '../state/shop-slice.ts';
import type { AvatarStill } from '../types/player.ts';
import { daysSinceJoined, initialsOf, joinedDateOf, profileViewOf } from './player-profile-view.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import type { PlayerDirectory } from './use-player-directory.ts';
import styles from './people-dialog.module.css';

const TURNTABLE_FRAMES = 48;

export interface PeopleDialogProps {
  open: boolean;
  people: readonly RoomPeer[];
  focus: RoomPeer | null;
  signedIn: boolean;
  directory: PlayerDirectory;
  portraitOf: (playerId: string, still: AvatarStill) => string | null;
  turntableOf: (playerId: string, frames: number, signal: AbortSignal) => Promise<string[] | null>;
  onFocus: (peer: RoomPeer | null) => void;
  onClose: () => void;
  onSignIn: () => void;
}

export default function PeopleDialog({
  open,
  people,
  focus,
  signedIn,
  directory,
  portraitOf,
  turntableOf,
  onFocus,
  onClose,
  onSignIn,
}: PeopleDialogProps) {
  const { messages, format, monthYear } = useUiLocale();
  const text = messages.people;
  const [portraits, setPortraits] = useState<{
    playerId: string;
    shots: Record<AvatarStill, string | null>;
  } | null>(null);
  const [turn, setTurn] = useState<{ playerId: string; frames: string[] } | null>(null);
  const focusId = open ? (focus?.playerId ?? null) : null;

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
    if (!open || !signedIn) return;
    const wanted = focus ? [focus] : people;
    for (const peer of wanted) if (peer.account) directory.load(peer.playerId);
  }, [open, signedIn, focus, people, directory]);

  const nameOf = (peer: RoomPeer) => {
    if (!peer.account) return { name: text.guest, handle: text.guestHandle };
    const view = profileViewOf({ account: true, signedIn, lookup: directory.get(peer.playerId) });
    if (view.kind === 'ready') {
      const { displayName, username } = view.profile;
      return {
        name: displayName ?? username ?? text.player,
        handle: username ? `@${username}` : '',
      };
    }
    if (view.kind === 'loading') return { name: text.player, handle: text.loadingName };
    return { name: text.player, handle: text.unknownHandle };
  };

  const list =
    people.length === 0 ? (
      <EmptyState icon="friends" title={text.empty} message={text.emptyHint} />
    ) : (
      <>
        <ul className={styles.list} data-people-list>
          {people.map((peer) => {
            const { name, handle } = nameOf(peer);
            return (
              <ListItem key={peer.playerId} className={styles.row} data-person={peer.playerId}>
                <PlayerName name={name} handle={handle} />
                <Button
                  size="sm"
                  surface="glass"
                  tone="neutral"
                  aria-haspopup="dialog"
                  onClick={() => onFocus(peer)}
                >
                  {text.view}
                </Button>
              </ListItem>
            );
          })}
        </ul>
      </>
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
          <PlayerCard
            name={name}
            handle={profile ? (profile.username ? `@${profile.username}` : '') : text.guestHandle}
            avatar={{
              label: format(text.avatar, { name }),
              src: profile?.avatarUrl ?? shots?.portrait ?? undefined,
              initials: profile ? initialsOf(profile) : undefined,
            }}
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
