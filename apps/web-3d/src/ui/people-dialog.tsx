'use client';

import {
  Alert,
  Avatar,
  Button,
  Dialog,
  EmptyState,
  ListItem,
  PlayerName,
  Skeleton,
  Text,
} from '@netverse/ui/react';
import { useEffect } from 'react';
import type { RoomPeer } from '../state/shop-slice.ts';
import { initialsOf, profileViewOf } from './player-profile-view.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import type { PlayerDirectory } from './use-player-directory.ts';
import styles from './people-dialog.module.css';

export interface PeopleDialogProps {
  open: boolean;
  people: readonly RoomPeer[];
  focus: RoomPeer | null;
  signedIn: boolean;
  directory: PlayerDirectory;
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
  onFocus,
  onClose,
  onSignIn,
}: PeopleDialogProps) {
  const { messages, format } = useUiLocale();
  const text = messages.people;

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
    if (view.kind === 'ready') {
      const name = view.profile.displayName ?? view.profile.username ?? text.player;
      return (
        <div className={styles.card} data-profile-state="ready">
          <Avatar
            label={format(text.avatar, { name })}
            src={view.profile.avatarUrl}
            initials={initialsOf(view.profile)}
          />
          <PlayerName
            name={name}
            handle={view.profile.username ? `@${view.profile.username}` : ''}
          />
        </div>
      );
    }
    if (view.kind === 'loading') {
      return (
        <div className={styles.card} data-profile-state="loading" aria-busy="true">
          <Text variant="meta" role="status">
            {text.loading}
          </Text>
          <Skeleton />
        </div>
      );
    }
    const message = {
      guest: text.guestProfile,
      'signed-out': text.signedOut,
      locked: text.locked,
      missing: text.missing,
      error: text.failed,
    }[view.kind];
    return (
      <div className={styles.feedback} data-profile-state={view.kind}>
        <Alert tone={view.kind === 'error' ? 'error' : 'info'}>{message}</Alert>
        {view.kind === 'signed-out' && (
          <Button size="sm" surface="neon" tone="cyan" duo="magenta" onClick={onSignIn}>
            {messages.account.actions.login}
          </Button>
        )}
        {view.kind === 'error' && (
          <Button
            size="sm"
            surface="glass"
            tone="neutral"
            onClick={() => directory.load(focus.playerId, true)}
          >
            {text.retry}
          </Button>
        )}
      </div>
    );
  };

  return (
    <Dialog
      open={open}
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
