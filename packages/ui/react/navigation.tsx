import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group';
import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { pageSteps } from '../src/pagination.mjs';
import { Button } from './actions.tsx';
import { Heading, Text } from './content.tsx';
import { Divider } from './display.tsx';
import { Badge } from './feedback.tsx';
import { Icon } from './icon.tsx';
import { classNames, splitVariants, useRememberedValue } from './shared.ts';
import { VARIANTS, type HeadingVariants, type TextLinkVariants } from './variants.generated.ts';

export type TabItem = { value: string; label: ReactNode; content: ReactNode; disabled?: boolean };

export type TabsProps = {
  label: string;
  items: readonly TabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
};

export function Tabs({ label, items, className, ...selection }: TabsProps) {
  return (
    <TabsPrimitive.Root
      {...selection}
      defaultValue={selection.defaultValue ?? items[0]?.value}
      className={classNames('nv-tabs', className)}
    >
      <TabsPrimitive.List className="nv-tabs__list" aria-label={label} loop>
        {items.map((item) => (
          <TabsPrimitive.Trigger
            key={item.value}
            value={item.value}
            disabled={item.disabled}
            className="nv-tabs__tab"
          >
            {item.label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {items.map((item) => (
        <TabsPrimitive.Content key={item.value} value={item.value} className="nv-tabs__panel">
          {item.content}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}

export type GroupNavItem = {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  content?: ReactNode;
  locked?: boolean;
};

export type GroupNavProps = {
  label: string;
  lockedLabel: string;
  items: readonly GroupNavItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  headingLevel?: HeadingVariants['level'];
  className?: string;
};

const NARROW_SCREEN = '(max-width: 720px)';

function watchNarrowScreen(change: () => void) {
  const query = window.matchMedia(NARROW_SCREEN);
  query.addEventListener('change', change);
  return () => query.removeEventListener('change', change);
}

function useNarrowScreen() {
  return useSyncExternalStore(
    watchNarrowScreen,
    () => window.matchMedia(NARROW_SCREEN).matches,
    () => false,
  );
}

export function GroupNav({
  label,
  lockedLabel,
  items,
  headingLevel = '3',
  className,
  ...selection
}: GroupNavProps) {
  const narrow = useNarrowScreen();
  const open = items.filter((item) => !item.locked);
  return (
    <TabsPrimitive.Root
      {...selection}
      defaultValue={selection.defaultValue ?? open[0]?.value}
      orientation={narrow ? 'horizontal' : 'vertical'}
      className={classNames('nv-group-nav', className)}
    >
      <TabsPrimitive.List className="nv-group-nav__list" aria-label={label} loop>
        {items.map((item) => (
          <TabsPrimitive.Trigger
            key={item.value}
            value={item.value}
            disabled={item.locked}
            className="nv-shape nv-group-nav__item"
            data-shape="notch"
            data-cut="sm"
            data-tone="cyan"
            data-duo="magenta"
            data-glow="none"
          >
            <span className="nv-group-nav__label">{item.label}</span>
            {item.locked && <Badge tone="magenta">{lockedLabel}</Badge>}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      <Divider orientation="vertical" className="nv-group-nav__split" />
      {open.map((item) => (
        <TabsPrimitive.Content key={item.value} value={item.value} className="nv-group-nav__panel">
          <header className="nv-group-nav__head">
            <Heading level={headingLevel}>{item.label}</Heading>
            {item.description !== undefined && (
              <Text variant="meta" tone="muted">
                {item.description}
              </Text>
            )}
          </header>
          {item.content}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}

export type SegmentOption = { value: string; label: ReactNode; disabled?: boolean };

export type SegmentedControlProps = {
  label: string;
  options: readonly SegmentOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  className?: string;
};

export function SegmentedControl({
  label,
  options,
  value,
  defaultValue,
  onValueChange,
  disabled,
  className,
}: SegmentedControlProps) {
  const [current, remember] = useRememberedValue(value, defaultValue ?? options[0]?.value ?? '');
  return (
    <ToggleGroupPrimitive.Root
      type="single"
      aria-label={label}
      value={current}
      onValueChange={(next) => {
        if (!next) return;
        remember(next);
        onValueChange?.(next);
      }}
      disabled={disabled}
      loop
      className={classNames('nv-segmented', className)}
    >
      {options.map((option) => (
        <ToggleGroupPrimitive.Item
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className="nv-segmented__item"
        >
          {option.label}
        </ToggleGroupPrimitive.Item>
      ))}
    </ToggleGroupPrimitive.Root>
  );
}

export type PaginationProps = {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  label: string;
  previousLabel: string;
  nextLabel: string;
  pageLabel: (page: number, totalPages: number) => string;
  disabled?: boolean;
  className?: string;
};

type PageStep = 'previous' | 'next';

export function Pagination({
  page,
  totalPages,
  onPageChange,
  label,
  previousLabel,
  nextLabel,
  pageLabel,
  disabled = false,
  className,
}: PaginationProps) {
  const { previous, next } = pageSteps(page, totalPages);
  const nav = useRef<HTMLElement>(null);
  const refocus = useRef<PageStep | null>(null);
  useEffect(() => {
    const step = refocus.current;
    refocus.current = null;
    if (step) nav.current?.querySelector<HTMLElement>(`[data-page-step="${step}"]`)?.focus();
  }, [page]);
  const go = (target: number, step: PageStep) => {
    if (pageSteps(target, totalPages)[step] === null)
      refocus.current = step === 'next' ? 'previous' : 'next';
    onPageChange(target);
  };
  return (
    <nav ref={nav} className={classNames('nv-pagination', className)} aria-label={label}>
      <Button
        size="sm"
        surface="glass"
        tone="neutral"
        state={previous === null || disabled ? 'disabled' : 'idle'}
        onClick={() => {
          if (previous !== null) go(previous, 'previous');
        }}
        data-page-step="previous"
      >
        <Icon name="chevronLeft" />
        {previousLabel}
      </Button>
      <span className="nv-pagination__current" aria-live="polite">
        {pageLabel(page, totalPages)}
      </span>
      <Button
        size="sm"
        surface="glass"
        tone="neutral"
        state={next === null || disabled ? 'disabled' : 'idle'}
        onClick={() => {
          if (next !== null) go(next, 'next');
        }}
        data-page-step="next"
      >
        {nextLabel}
        <Icon name="chevron" />
      </Button>
    </nav>
  );
}

type LinkStyle = TextLinkVariants & { className?: string };

export type TextLinkProps =
  | (LinkStyle & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'style'> & { href: string })
  | (LinkStyle & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style'> & { href?: undefined });

export function TextLink(props: TextLinkProps) {
  const { data, rest } = splitVariants(props, VARIANTS.TextLink, { tone: 'cyan' });
  const { className, ...native } = rest as TextLinkProps;
  const classes = classNames('nv-link', className);
  if (native.href !== undefined) {
    return (
      <a {...(native as AnchorHTMLAttributes<HTMLAnchorElement>)} className={classes} {...data} />
    );
  }
  return (
    <button
      type="button"
      {...(native as ButtonHTMLAttributes<HTMLButtonElement>)}
      className={classes}
      {...data}
    />
  );
}
