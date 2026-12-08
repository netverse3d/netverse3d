'use client';

import { isClaimedKey } from '@netverse/ui/keys';
import { Badge, Button, Heading, Overlay, Panel, Text } from '@netverse/ui/react';
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { rentalConfirmationAccepted, rentalConfirmationCancelled } from '../state/shop-slice.ts';
import type { AppDispatch, RootState } from '../state/store.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import styles from './rental-confirmation.module.css';

export default function RentalConfirmation() {
  const { messages } = useUiLocale();
  const dispatch = useDispatch<AppDispatch>();
  const rentalConfirmation = useSelector((state: RootState) => state.shop.rentalConfirmation);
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

  if (!rentalConfirmation) return null;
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
