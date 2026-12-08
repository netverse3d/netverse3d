'use client';

import { Button, Divider, Panel, Text } from '@netverse/ui/react';
import { useEffect, useState, type ReactNode } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../state/store.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import styles from './status-card.module.css';

function useClock(clock: Intl.DateTimeFormat): string {
  const [time, setTime] = useState('');
  useEffect(() => {
    const tick = () => setTime(clock.format(new Date()));
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [clock]);
  return time;
}

export default function StatusCard({
  bell,
  children,
  expand,
}: {
  bell: ReactNode;
  children: ReactNode;
  expand?: { label: string; onClick: () => void };
}) {
  const { messages, clock } = useUiLocale();
  const time = useClock(clock);
  const shopName = useSelector(
    (state: RootState) =>
      state.shop.recipes.find((recipe) => recipe.id === state.shop.scene.recipeId)?.name ?? '',
  );
  if (expand) {
    return (
      <Button
        shape="pill"
        surface="glass"
        tone="cyan"
        onClick={expand.onClick}
        aria-label={time ? `${expand.label} · ${time}` : expand.label}
        data-compact-status
      >
        <time data-status-time>{time || '\u00a0'}</time>
      </Button>
    );
  }

  return (
    <Panel
      className={styles.card}
      aria-label={messages.statusCard.label}
      shape="bevel"
      cut="md"
      surface="glass"
      tone="cyan"
      duo="magenta"
      data-status-card
    >
      <div className={styles.grid}>
        <div className={styles.place}>
          <Text as="time" variant="value" className={styles.clock} data-status-time>
            {time || '\u00a0'}
          </Text>
          <Text variant="meta" tone="muted" className={styles.shop} data-status-shop>
            {shopName}
          </Text>
        </div>
        {bell}
        <Divider className={styles.rule} />
        <div className={styles.account}>{children}</div>
      </div>
    </Panel>
  );
}
