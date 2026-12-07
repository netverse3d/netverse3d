'use client';

import { Panel, Select, Switch, Text } from '@netverse/ui/react';
import type { FrameMeasurement } from '@netverse/game-assets/runtime/frame-measurement.mjs';
import { useDispatch, useSelector } from 'react-redux';
import {
  QUALITY_LEVELS,
  isQualityLevel,
  qualityRequested,
  recipeRequested,
  type SceneState,
} from '../state/shop-slice.ts';
import type { AppDispatch, RootState } from '../state/store.ts';
import styles from './hud.module.css';
import { useUiLocale } from './text/locale-provider.tsx';

function statusOf(state: SceneState) {
  if (state.lost) return 'lost';
  if (!state.ready) return 'loading';
  return state.restored ? 'restored' : 'ready';
}

export default function Hud({
  contactShadows,
  onContactShadowsChange,
  measuring,
  frameMetrics,
}: {
  contactShadows: boolean;
  onContactShadowsChange: (enabled: boolean) => void;
  measuring: boolean;
  frameMetrics: FrameMeasurement | null;
}) {
  const { messages, format, number, decimal } = useUiLocale();
  const dispatch = useDispatch<AppDispatch>();
  const stats = useSelector((state: RootState) => state.shop.stats);
  const scene = useSelector((state: RootState) => state.shop.scene);
  const recipes = useSelector((state: RootState) => state.shop.recipes);
  const error = useSelector((state: RootState) => state.shop.error);
  const warn = Boolean(error) || scene.lost;
  return (
    <Panel
      as="div"
      className={styles.hud}
      role="status"
      shape="notch"
      cut="sm"
      tone="cyan"
      duo="magenta"
    >
      <div className={styles.stats}>
        <Text as="span" variant="meta" data-hud-stat="fps">
          {messages.hud.fps}{' '}
          <Text as="strong" variant="value" className={styles.counter}>
            {number.format(stats.fps)}
          </Text>
        </Text>
        <Text as="span" variant="meta" data-hud-stat="calls">
          {messages.hud.calls}{' '}
          <Text as="strong" variant="value" className={styles.counter}>
            {number.format(stats.calls)}
          </Text>
        </Text>
        <Text as="span" variant="meta" data-hud-stat="triangles">
          {messages.hud.triangles}{' '}
          <Text as="strong" variant="value">
            {number.format(stats.triangles)}
          </Text>
        </Text>
      </div>
      <div className={styles.fields}>
        <Select
          label={messages.hud.shop}
          value={scene.recipeId}
          options={recipes.map((recipe) => ({ value: recipe.id, label: recipe.name }))}
          onValueChange={(value) => {
            dispatch(recipeRequested(value));
          }}
          returnFocus={false}
          data-hud-shop
        />
        <Select
          label={messages.hud.quality}
          value={scene.quality}
          options={QUALITY_LEVELS.map((level) => ({
            value: level,
            label: messages.quality[level],
          }))}
          onValueChange={(value) => {
            if (isQualityLevel(value)) dispatch(qualityRequested(value));
          }}
          returnFocus={false}
          data-hud-quality
        />
      </div>
      <Switch
        label={messages.hud.contactShadows}
        data-hud-contact-shadows
        checked={contactShadows}
        onCheckedChange={onContactShadowsChange}
      />
      {measuring && (
        <Text variant="meta" data-hud-frame-metrics>
          {frameMetrics
            ? format(messages.hud.frameMetrics, {
                fps: Math.round(frameMetrics.fps),
                median: decimal.format(frameMetrics.median),
                p95: decimal.format(frameMetrics.p95),
                duration: decimal.format(frameMetrics.duration / 1000),
              })
            : messages.hud.measuring}
        </Text>
      )}
      <Text variant="meta" tone={warn ? 'error' : 'info'}>
        {error
          ? format(messages.status.error, { reason: error })
          : messages.status[statusOf(scene)]}
      </Text>
    </Panel>
  );
}
