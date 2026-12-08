'use client';

import { Button, IconButton, Panel, Text } from '@netverse/ui/react';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { remainingSeconds, useRequested } from '../state/shop-slice.ts';
import type { AppDispatch, RootState } from '../state/store.ts';
import { formatSessionDuration } from './session-time.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import styles from './seat-desktop.module.css';

export default function SeatDesktop({
  open,
  onOpenChange,
  allowExpand,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allowExpand: boolean;
}) {
  const { messages, format } = useUiLocale();
  const dispatch = useDispatch<AppDispatch>();
  const session = useSelector((state: RootState) => state.shop.session);
  const leaving = useSelector((state: RootState) => state.shop.seating.pending?.action === 'leave');
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!session) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [session]);

  if (!session) return null;

  const seconds = remainingSeconds(session.endsAt, now, session.offset);
  const machine = format(messages.seat.machine, { seatId: session.seatId.replace(/^seat-/, '') });
  const timer = (
    <Text
      as="time"
      variant="value"
      tone={seconds < 60 ? 'warning' : 'info'}
      className={seconds < 60 ? styles.timerWarning : styles.timer}
      aria-live="polite"
      data-session-timer
    >
      {formatSessionDuration(seconds)}
    </Text>
  );
  const endSession = (
    <Button
      size={open ? 'md' : 'sm'}
      surface="neon"
      tone="danger"
      state={leaving ? 'pending' : 'idle'}
      onClick={() => dispatch(useRequested())}
      data-end-session
    >
      {leaving ? messages.seat.pendingLeave : messages.seat.endSession}
    </Button>
  );

  if (!open) {
    return (
      <Panel
        as="div"
        className={styles.bar}
        aria-label={format(messages.seat.sessionBarLabel, { machine })}
        data-session-bar
        data-seat={session.seatId}
        shape="bevel-all"
        cut="md"
        surface="glass"
        tone="primary"
        duo="cyan"
      >
        <div className={styles.barRow}>
          {timer}
          {allowExpand && (
            <Button
              size="sm"
              surface="glass"
              tone="cyan"
              onClick={() => onOpenChange(true)}
              data-desktop-restore
            >
              {messages.seat.machineScreen}
            </Button>
          )}
          {endSession}
        </div>
      </Panel>
    );
  }

  return (
    <Panel
      className={styles.desktop}
      aria-label={format(messages.seat.desktopLabel, { machine })}
      data-seat-desktop
      data-desktop-open="true"
      data-seat={session.seatId}
      shape="bevel-all"
      cut="md"
      tone="cyan"
      duo="magenta"
      title={machine}
      meta={timer}
      action={
        <IconButton
          icon="minimize"
          label={messages.seat.minimizeDesktop}
          tone="neutral"
          surface="glass"
          onClick={() => onOpenChange(false)}
          data-desktop-minimize
        />
      }
    >
      <div className={styles.body}>
        <div className={styles.tiles}>
          {[1, 2, 3].map((number) => (
            <Button
              key={number}
              surface="glass"
              tone="neutral"
              state="disabled"
              aria-disabled="true"
            >
              {messages.seat.comingSoon}
            </Button>
          ))}
        </div>
        {endSession}
      </div>
    </Panel>
  );
}
