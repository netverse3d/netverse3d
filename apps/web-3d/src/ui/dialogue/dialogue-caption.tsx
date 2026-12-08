'use client';

import { Subtitle } from '@netverse/ui/react';
import { useSyncExternalStore } from 'react';
import type { DialoguePlayer } from './dialogue-player.ts';

const emptySnapshot = () => null;

export function DialogueCaption({ player }: { player: DialoguePlayer }) {
  const view = useSyncExternalStore(player.subscribe, player.getSnapshot, emptySnapshot);
  return (
    <Subtitle
      speaker={view?.caption?.speaker}
      text={view?.caption?.text}
      lang={view?.caption?.locale}
    />
  );
}
