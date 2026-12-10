'use client';

import { Alert, Button, DropdownMenu, KeyHint } from '@netverse/ui/react';
import { useDispatch, useSelector } from 'react-redux';
import { personMenuOpened, useRequested, type NearbyAction } from '../state/shop-slice.ts';
import type { AppDispatch, RootState } from '../state/store.ts';
import { contextActionOf } from './hud-zones.ts';
import { personActionsFor, type PersonActionId } from './person-actions.ts';
import type { Messages } from './text/message-types.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import styles from './context-action.module.css';

type ActionText = { hint: string; button: string; pending: string };

const SEAT_TEXT = (messages: Messages): ActionText => ({
  hint: messages.seat.prompt,
  button: messages.seat.sit,
  pending: messages.seat.pendingSit,
});

export interface ContextPeople {
  nameOf(playerId: string): string;
  run(playerId: string, action: PersonActionId): void;
}

export function keyLabel(code: string): string {
  return code.replace(/^Key/, '');
}

function PersonAction({ action, people }: { action: NearbyAction; people: ContextPeople }) {
  const { messages, format } = useUiLocale();
  const dispatch = useDispatch<AppDispatch>();
  const open = useSelector((state: RootState) => state.shop.personMenu === action.target);
  const text = messages.people;
  const name = people.nameOf(action.target);
  return (
    <div className={styles.action} data-context-action={action.id} data-person={action.target}>
      <KeyHint className={styles.hint} keyLabel={keyLabel(action.key)} aria-live="polite">
        {format(text.interactHint, { name })}
      </KeyHint>
      <DropdownMenu
        side="top"
        align="center"
        open={open}
        onOpenChange={(next) => dispatch(personMenuOpened(next ? action.target : null))}
        label={format(text.menu, { name })}
        title={name}
        fit="content"
        items={personActionsFor({ account: true, place: 'nearby' }).map((item) => ({
          id: item.id,
          icon: item.icon,
          label: text.actions[item.id],
          hint: item.enabled ? undefined : text.soonTag,
          disabled: !item.enabled,
          onSelect: () => people.run(action.target, item.id),
        }))}
        trigger={
          <Button className={styles.menuButton} surface="glass" tone="cyan" icon="friends">
            {text.interactButton}
          </Button>
        }
      />
    </div>
  );
}

export default function ContextAction({ people }: { people: ContextPeople }) {
  const { messages } = useUiLocale();
  const dispatch = useDispatch<AppDispatch>();
  const action = useSelector((state: RootState) => contextActionOf(state.shop));
  const seating = useSelector((state: RootState) => state.shop.seating);
  if (!action) return null;
  if (action.label === 'interact') return <PersonAction action={action} people={people} />;
  const text = SEAT_TEXT(messages);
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
