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
import { vi } from './text/vi.ts';

function statusOf(state: SceneState, error: string | null): string {
  if (error) return vi.status.error(error);
  if (state.lost) return vi.status.lost;
  if (!state.ready) return vi.status.loading;
  return state.restored ? vi.status.restored : vi.status.ready;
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
          {vi.hud.fps}{' '}
          <Text as="strong" variant="value" className={styles.counter}>
            {stats.fps}
          </Text>
        </Text>
        <Text as="span" variant="meta" data-hud-stat="calls">
          {vi.hud.calls}{' '}
          <Text as="strong" variant="value" className={styles.counter}>
            {stats.calls}
          </Text>
        </Text>
        <Text as="span" variant="meta" data-hud-stat="triangles">
          {vi.hud.triangles}{' '}
          <Text as="strong" variant="value">
            {stats.triangles.toLocaleString('vi-VN')}
          </Text>
        </Text>
      </div>
      <div className={styles.fields}>
        <Select
          label={vi.hud.shop}
          value={scene.recipeId}
          options={recipes.map((recipe) => ({ value: recipe.id, label: recipe.name }))}
          onValueChange={(value) => {
            dispatch(recipeRequested(value));
          }}
          returnFocus={false}
          data-hud-shop
        />
        <Select
          label={vi.hud.quality}
          value={scene.quality}
          options={QUALITY_LEVELS.map((level) => ({ value: level, label: vi.quality[level] }))}
          onValueChange={(value) => {
            if (isQualityLevel(value)) dispatch(qualityRequested(value));
          }}
          returnFocus={false}
          data-hud-quality
        />
      </div>
      <Switch
        label={vi.hud.contactShadows}
        data-hud-contact-shadows
        checked={contactShadows}
        onCheckedChange={onContactShadowsChange}
      />
      {measuring && (
        <Text variant="meta" data-hud-frame-metrics>
          {frameMetrics
            ? vi.hud.frameMetrics(
                frameMetrics.fps,
                frameMetrics.median,
                frameMetrics.p95,
                frameMetrics.duration,
              )
            : vi.hud.measuring}
        </Text>
      )}
      <Text variant="meta" tone={warn ? 'error' : 'info'}>
        {statusOf(scene, error)}
      </Text>
    </Panel>
  );
}
