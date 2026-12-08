'use client';

import { Alert, Button, KeyHint } from '@netverse/ui/react';
import { useDispatch, useSelector } from 'react-redux';
import { useRequested, type ActionLabel } from '../state/shop-slice.ts';
import type { AppDispatch, RootState } from '../state/store.ts';
import { contextActionOf } from './hud-zones.ts';
import type { Messages } from './text/message-types.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import styles from './context-action.module.css';

type ActionText = { hint: string; button: string; pending: string };

const ACTION_TEXT: Record<ActionLabel, (messages: Messages) => ActionText> = {
  sit: (messages) => ({
    hint: messages.seat.prompt,
    button: messages.seat.sit,
    pending: messages.seat.pendingSit,
  }),
};

export function keyLabel(code: string): string {
  return code.replace(/^Key/, '');
}

export default function ContextAction() {
  const { messages } = useUiLocale();
  const dispatch = useDispatch<AppDispatch>();
  const action = useSelector((state: RootState) => contextActionOf(state.shop));
  const seating = useSelector((state: RootState) => state.shop.seating);
  if (!action) return null;
  const text = ACTION_TEXT[action.label](messages);
  const waiting =
    seating.pending?.action === action.label && seating.pending.seatId === action.target;
  const denied = seating.denied?.seatId === action.target ? seating.denied.reason : null;
  return (
    <div
      className={styles.action}
      data-context-action={action.id}
      data-seat={action.target}
      aria-busy={waiting || undefined}
    >
      {denied && <Alert tone="warning">{messages.seat.denied[denied]}</Alert>}
      {seating.error && <Alert tone="error">{messages.seat.roomError}</Alert>}
      <KeyHint className={styles.hint} keyLabel={keyLabel(action.key)} aria-live="polite">
        {waiting ? text.pending : text.hint}
      </KeyHint>
      <Button
        className={styles.button}
        state={waiting ? 'pending' : 'idle'}
        onClick={() => dispatch(useRequested())}
      >
        {waiting ? text.pending : text.button}
      </Button>
    </div>
  );
}
