'use client';

import { isClaimedKey } from '@netverse/ui/keys';
import { Alert, Badge, Button, Heading, KeyHint, Overlay, Panel, Text } from '@netverse/ui/react';
import { useDispatch, useSelector } from 'react-redux';
import { useEffect, useState } from 'react';
import {
  rentalConfirmationAccepted,
  rentalConfirmationCancelled,
  remainingSeconds,
  useRequested,
} from '../state/shop-slice.ts';
import type { AppDispatch, RootState } from '../state/store.ts';
import { formatSessionDuration } from './session-time.ts';
import styles from './seat-prompt.module.css';
import { useUiLocale } from './text/locale-provider.tsx';

export default function SeatPrompt() {
  const { messages } = useUiLocale();
  const dispatch = useDispatch<AppDispatch>();
  const nearbySeat = useSelector((state: RootState) => state.shop.nearbySeat);
  const seating = useSelector((state: RootState) => state.shop.seating);
  const rentalConfirmation = useSelector((state: RootState) => state.shop.rentalConfirmation);
  const session = useSelector((state: RootState) => state.shop.session);
  const ready = useSelector((state: RootState) => state.shop.scene.ready);
  const seatReady = useSelector((state: RootState) => state.shop.scene.seatReady);
  const [now, setNow] = useState(Date.now);
  const seatId = seating.seated ?? nearbySeat;
  useEffect(() => {
    if (!session || seatReady) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [seatReady, session]);
  useEffect(() => {
    if (!rentalConfirmation) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || isClaimedKey(event)) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        if (event.target instanceof Element && event.target.closest('[data-rental-cancel]')) {
          dispatch(rentalConfirmationCancelled());
          return;
        }
        document.querySelector<HTMLFormElement>('[data-rental-confirmation] form')?.requestSubmit();
        return;
      }
      if (event.key !== 'Escape') return;
      event.preventDefault();
      dispatch(rentalConfirmationCancelled());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch, rentalConfirmation]);

  if (rentalConfirmation) {
    return (
      <Overlay className={styles.overlay}>
        <Panel
          className={styles.dialog}
          role="dialog"
          aria-modal="true"
          aria-labelledby="rental-title"
          data-rental-confirmation
          shape="bevel-all"
          cut="lg"
          tone="primary"
          duo="magenta"
          surface="solid"
        >
          <Text variant="label" tone="info">
            {messages.seat.rentPriceLabel}
          </Text>
          <Heading id="rental-title">{messages.seat.rentTitle}</Heading>
          <Text variant="meta">{messages.seat.rentMessage}</Text>
          <div>
            <Badge tone="highlight">{messages.seat.freePrice}</Badge>
          </div>
          <form
            className={styles.actions}
            onSubmit={(event) => {
              event.preventDefault();
              dispatch(rentalConfirmationAccepted(rentalConfirmation));
            }}
          >
            <Button
              surface="glass"
              tone="neutral"
              data-rental-cancel
              onClick={() => dispatch(rentalConfirmationCancelled())}
            >
              {messages.seat.cancel}
            </Button>
            <Button type="submit" autoFocus>
              {messages.seat.rentConfirm}
            </Button>
          </form>
        </Panel>
      </Overlay>
    );
  }

  if (!ready || !seating.available || !seatId) return null;
  const seated = seating.seated !== null;
  const waiting = seating.pending?.action === 'sit' && seating.pending.seatId === seatId;
  if (seated) {
    if (seatReady) return null;
    const seconds = session ? remainingSeconds(session.endsAt, now, session.offset) : 0;
    return (
      <Panel
        className={styles.session}
        data-seat={seatId}
        data-seated="true"
        aria-label={messages.seat.sessionLabel}
        shape="notch"
        cut="sm"
        tone="cyan"
        duo="magenta"
      >
        <div className={styles.sessionDetails}>
          <Text as="span" variant="label">
            {messages.seat.sessionLabel}
          </Text>
          <Text
            as="time"
            variant="value"
            tone={seconds < 60 ? 'warning' : 'info'}
            className={seconds < 60 ? styles.timerWarning : styles.timer}
            data-session-timer
            aria-live="polite"
          >
            {formatSessionDuration(seconds)}
          </Text>
        </div>
        <Button
          surface="neon"
          tone="danger"
          state={seating.pending?.action === 'leave' ? 'pending' : 'idle'}
          onClick={() => dispatch(useRequested())}
        >
          {seating.pending?.action === 'leave'
            ? messages.seat.pendingLeave
            : messages.seat.endSession}
        </Button>
      </Panel>
    );
  }
  return (
    <div
      className={styles.prompt}
      data-seat={seatId}
      data-seated={String(seated)}
      aria-busy={waiting || undefined}
    >
      {!seated && seating.denied?.seatId === seatId && (
        <Alert tone="warning">{messages.seat.denied[seating.denied.reason]}</Alert>
      )}
      {seating.error && <Alert tone="error">{messages.seat.roomError}</Alert>}
      <KeyHint className={styles.hint} keyLabel={messages.seat.key} aria-live="polite">
        {waiting ? messages.seat.pendingSit : messages.seat.prompt}
      </KeyHint>
      <Button
        className={styles.button}
        state={waiting ? 'pending' : 'idle'}
        onClick={() => dispatch(useRequested())}
      >
        {waiting ? messages.seat.pendingSit : messages.seat.sit}
      </Button>
    </div>
  );
}
