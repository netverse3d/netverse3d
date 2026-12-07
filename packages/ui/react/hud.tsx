import type { HTMLAttributes, ReactNode } from 'react';
import { classNames, splitVariants } from './shared.ts';
import { VARIANTS, type HudZoneVariants } from './variants.generated.ts';

type NativeBlock = Omit<HTMLAttributes<HTMLElement>, 'style' | 'hidden' | 'children'>;

export type HudZoneName = NonNullable<HudZoneVariants['zone']>;
export type HudZoneState = NonNullable<HudZoneVariants['state']>;

export type HudFrameProps = NativeBlock & {
  label: string;
  scene?: ReactNode;
  children: ReactNode;
};

export function HudFrame({ label, scene, className, children, ...native }: HudFrameProps) {
  return (
    <section {...native} className={classNames('nv-hud', className)} aria-label={label}>
      <div className="nv-shape nv-hud__frame" data-shape="bevel-all" data-cut="lg" data-glow="none">
        {scene !== undefined && <div className="nv-hud__scene">{scene}</div>}
        {children}
      </div>
    </section>
  );
}

export type HudZoneProps = NativeBlock & {
  zone: HudZoneName;
  state?: HudZoneState;
  children?: ReactNode;
};

export function HudZone(props: HudZoneProps) {
  const { rest } = splitVariants(props, VARIANTS.HudZone);
  const { className, children, ...native } = rest as Omit<HudZoneProps, 'zone' | 'state'>;
  const state = props.state ?? 'expanded';
  const hidden = state === 'hidden';
  return (
    <div
      {...native}
      className={classNames('nv-hud-zone', className)}
      data-zone={props.zone}
      data-state={state}
      hidden={hidden}
      inert={hidden}
    >
      {children}
    </div>
  );
}
