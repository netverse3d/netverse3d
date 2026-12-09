import type { HTMLAttributes, ReactNode } from 'react';
import { SegmentedControl } from './navigation.tsx';
import { classNames, splitVariants, useRememberedValue } from './shared.ts';
import { VARIANTS, type CharacterStageVariants } from './variants.generated.ts';

export type CharacterView = { value: string; label: ReactNode; src: string | null };

export type CharacterStageProps = CharacterStageVariants &
  Omit<HTMLAttributes<HTMLElement>, 'style' | 'title' | 'defaultValue'> & {
    label: string;
    viewsLabel?: string;
    views: readonly CharacterView[];
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    emptyLabel: ReactNode;
  };

export function CharacterStage(props: CharacterStageProps) {
  const { data, rest } = splitVariants(props, VARIANTS.CharacterStage, {
    shape: 'bevel-all',
    cut: 'lg',
    tone: 'cyan',
    duo: 'magenta',
    surface: 'solid',
  });
  const {
    label,
    viewsLabel,
    views,
    value,
    defaultValue,
    onValueChange,
    emptyLabel,
    className,
    ...native
  } = rest as CharacterStageProps;
  const [current, remember] = useRememberedValue(value, defaultValue ?? views[0]?.value ?? '');
  const view = views.find((item) => item.value === current) ?? views[0];
  return (
    <figure {...native} className={classNames('nv-character-stage', className)}>
      <div
        className="nv-shape nv-character-stage__frame"
        {...data}
        data-empty={view?.src ? undefined : ''}
      >
        {view?.src ? (
          <img src={view.src} alt={label} />
        ) : (
          <p className="nv-character-stage__empty">{emptyLabel}</p>
        )}
      </div>
      {views.length > 1 && (
        <SegmentedControl
          className="nv-character-stage__views"
          label={viewsLabel ?? label}
          value={current}
          onValueChange={(next) => {
            remember(next);
            onValueChange?.(next);
          }}
          options={views.map(({ value: option, label: optionLabel }) => ({
            value: option,
            label: optionLabel,
          }))}
        />
      )}
    </figure>
  );
}
