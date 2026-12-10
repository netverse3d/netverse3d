import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Button, IconButton } from './actions.tsx';
import { Icon } from './icon.tsx';
import { MediaImage } from './media.tsx';
import type { MenuItem } from './overlays.tsx';
import { closesOnCancel } from '../src/interaction.mjs';
import { classNames, splitVariants } from './shared.ts';
import { Alert, Status } from './feedback.tsx';
import { Text } from './content.tsx';
import {
  VARIANTS,
  type ConfirmDialogVariants,
  type DialogVariants,
  type ListItemVariants,
  type PanelVariants,
  type ShopCardVariants,
  type TileVariants,
} from './variants.generated.ts';

type NativeBlock = Omit<HTMLAttributes<HTMLElement>, 'style' | 'title'>;

export type PanelProps = PanelVariants &
  NativeBlock & {
    as?: 'section' | 'div' | 'article' | 'aside' | 'header' | 'footer';
    title?: ReactNode;
    titleId?: string;
    titleLevel?: 1 | 2 | 3;
    subtitle?: ReactNode;
    meta?: ReactNode;
    action?: ReactNode;
  };

export function Panel(props: PanelProps) {
  const { data, rest } = splitVariants(props, VARIANTS.Panel, { duo: 'cyan' });
  const {
    as: Tag = 'section',
    title,
    titleId,
    titleLevel = 2,
    subtitle,
    meta,
    action,
    className,
    children,
    ...native
  } = rest as PanelProps;
  const hasHead = title !== undefined || meta !== undefined || action !== undefined;
  const TitleTag = `h${titleLevel}` as 'h1' | 'h2' | 'h3';
  return (
    <Tag {...native} className={classNames('nv-shape nv-panel', className)} {...data}>
      {hasHead && (
        <header className="nv-panel__head">
          {title !== undefined && (
            <div className="nv-panel__heading">
              <TitleTag id={titleId} className="nv-panel__title">
                {title}
              </TitleTag>
              {subtitle !== undefined && <p className="nv-panel__subtitle">{subtitle}</p>}
            </div>
          )}
          {meta !== undefined && <span className="nv-panel__meta">{meta}</span>}
          {action}
        </header>
      )}
      {children}
    </Tag>
  );
}

export type DialogProps = DialogVariants &
  Omit<HTMLAttributes<HTMLDialogElement>, 'style' | 'title' | 'onClose' | 'children'> & {
    open: boolean;
    title: ReactNode;
    titleId: string;
    titleLevel?: 1 | 2 | 3;
    subtitle?: ReactNode;
    busy?: boolean;
    actions?: ReactNode;
    step?: string;
    children: ReactNode;
  } & (
    | { dismissible?: true; closeLabel: string; onClose: () => void }
    | { dismissible: false; closeLabel?: never; onClose?: never }
  );

function useMeasuredHeight(active: boolean) {
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const frame = viewport.current;
    const node = content.current;
    if (!active || !frame || !node) return;
    let previous = 0;
    let request = 0;
    const measure = () => {
      const next = node.getBoundingClientRect().height;
      if (!next || next === previous) return;
      if (!previous) {
        previous = next;
        frame.style.transition = 'none';
        frame.style.setProperty('--nv-dialog-height', `${next}px`);
        void frame.offsetHeight;
        frame.style.removeProperty('transition');
        return;
      }
      frame.dataset.resizing = 'true';
      previous = next;
      frame.style.setProperty('--nv-dialog-height', `${next}px`);
      cancelAnimationFrame(request);
      request = requestAnimationFrame(() => {
        void settled(frame).then(() => {
          if (frame.getAnimations().length === 0) delete frame.dataset.resizing;
        });
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(request);
      frame.style.removeProperty('--nv-dialog-height');
      delete frame.dataset.resizing;
    };
  }, [active]);
  return { viewport, content };
}

function settled(element: Element) {
  return Promise.all(element.getAnimations().map((animation) => animation.finished)).then(
    () => undefined,
    () => undefined,
  );
}

export function Dialog({
  open,
  step,
  title,
  titleId,
  titleLevel,
  subtitle,
  closeLabel,
  onClose,
  dismissible = true,
  busy = false,
  actions,
  size,
  className,
  children,
  ...native
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(open);
  const { viewport, content } = useMeasuredHeight(mounted);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      if (mounted && !dialog.open) {
        dialog.showModal();
        dialog.querySelector<HTMLElement>('[data-dialog-autofocus]')?.focus();
      }
      return;
    }
    if (dialog.open) dialog.close();
    let live = true;
    void settled(dialog).then(() => {
      if (live) setMounted(false);
    });
    return () => {
      live = false;
    };
  }, [open, mounted]);
  return (
    <dialog
      {...native}
      ref={ref}
      className={classNames('nv-modal', className)}
      data-size={size === 'md' ? undefined : size}
      aria-labelledby={titleId}
      {...{ closedby: dismissible ? 'closerequest' : 'none' }}
      onKeyDown={(event: KeyboardEvent) => event.stopPropagation()}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        if (dismissible && closesOnCancel(busy)) onClose?.();
      }}
      onClose={(event) => {
        if (event.target !== event.currentTarget || !open) return;
        if (dismissible) {
          onClose?.();
          return;
        }
        requestAnimationFrame(() => {
          const dialog = ref.current;
          if (!dialog || dialog.open) return;
          dialog.showModal();
          dialog.querySelector<HTMLElement>('[data-dialog-autofocus]')?.focus();
        });
      }}
    >
      {mounted && (
        <Panel
          as="div"
          className="nv-dialog"
          shape="bevel-all"
          cut="lg"
          tone="primary"
          duo="magenta"
          surface="solid"
          title={
            <span key={step} className="nv-dialog__title">
              {title}
            </span>
          }
          titleId={titleId}
          titleLevel={titleLevel}
          subtitle={
            subtitle === undefined ? undefined : (
              <span key={step} className="nv-dialog__title">
                {subtitle}
              </span>
            )
          }
          action={
            dismissible && closeLabel ? (
              <IconButton
                icon="close"
                label={closeLabel}
                tone="neutral"
                surface="glass"
                disabled={busy}
                onClick={onClose}
              />
            ) : undefined
          }
        >
          <div ref={viewport} className="nv-dialog__viewport">
            <div ref={content} className="nv-dialog__content">
              <div key={step} className="nv-dialog__step" data-dialog-step={step}>
                {children}
              </div>
            </div>
          </div>
          {actions !== undefined && <div className="nv-dialog__actions">{actions}</div>}
        </Panel>
      )}
    </dialog>
  );
}

export type ConfirmDialogProps = ConfirmDialogVariants & {
  open: boolean;
  title: ReactNode;
  titleId: string;
  closeLabel: string;
  description: ReactNode;
  confirmLabel: ReactNode;
  cancelLabel: ReactNode;
  error?: ReactNode;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  open,
  title,
  titleId,
  closeLabel,
  description,
  confirmLabel,
  cancelLabel,
  error,
  busy = false,
  tone,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Dialog
      className="nv-confirm"
      open={open}
      title={title}
      titleId={titleId}
      closeLabel={closeLabel}
      busy={busy}
      onClose={onCancel}
      data-tone={tone === 'danger' ? 'danger' : undefined}
    >
      <div className="nv-confirm__body">
        <Text>{description}</Text>
        {error && <Alert tone="error">{error}</Alert>}
        <div className="nv-confirm__actions">
          <Button
            tone="neutral"
            surface="glass"
            disabled={busy}
            onClick={onCancel}
            data-confirm-cancel
            data-dialog-autofocus={tone === 'danger' ? '' : undefined}
          >
            {cancelLabel}
          </Button>
          <Button
            tone={tone === 'danger' ? 'danger' : 'primary'}
            state={busy ? 'pending' : 'idle'}
            onClick={onConfirm}
            data-confirm-accept
            data-dialog-autofocus={tone === 'danger' ? undefined : ''}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export type ShopCardProps = ShopCardVariants &
  NativeBlock & {
    name: ReactNode;
    about?: ReactNode;
    imageSrc?: string;
    rows?: Array<{ icon: 'monitor' | 'seats' | 'friends'; label: ReactNode }>;
    status?: ReactNode;
    action?: ReactNode;
  };

export function ShopCard(props: ShopCardProps) {
  const { data, rest } = splitVariants(props, VARIANTS.ShopCard, {
    shape: 'bevel-all',
    cut: 'lg',
    duo: 'cyan',
  });
  const {
    name,
    about,
    imageSrc,
    rows = [],
    status,
    action,
    className,
    ...native
  } = rest as ShopCardProps;
  return (
    <article {...native} className={classNames('nv-shape nv-card', className)} {...data}>
      <div className="nv-shape nv-card__media" data-tone="cyan" data-surface="solid">
        {imageSrc && <MediaImage src={imageSrc} alt="" loading="lazy" />}
      </div>
      <div className="nv-card__body">
        <h3 className="nv-card__title">{name}</h3>
        {about && <p className="nv-card__about">{about}</p>}
        {rows.map((row, index) => (
          <span key={index} className="nv-card__row">
            <Icon name={row.icon} />
            {row.label}
          </span>
        ))}
        {(status || action) && (
          <div className="nv-card__foot">
            {status && <Status>{status}</Status>}
            {action}
          </div>
        )}
      </div>
    </article>
  );
}

export type TileProps = TileVariants & NativeBlock;

export function Tile({ className, children, ...native }: TileProps) {
  return (
    <div {...native} className={classNames('nv-shape nv-tile', className)}>
      {children}
    </div>
  );
}

export type ListItemActions = {
  label: string;
  items: readonly MenuItem[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export type ListItemProps = ListItemVariants &
  Omit<HTMLAttributes<HTMLLIElement>, 'style'> & {
    onActivate?: () => void;
    activatePopup?: 'dialog';
    actions?: ListItemActions;
  };

export function ListItem(props: ListItemProps) {
  const { data, rest } = splitVariants(props, VARIANTS.ListItem);
  const { className, children, onActivate, activatePopup, actions, ...native } =
    rest as ListItemProps;
  const [ownOpen, setOwnOpen] = useState(false);
  const groupId = useId();
  const groupRef = useRef<HTMLDivElement>(null);
  const expanded = actions ? (actions.open ?? ownOpen) : false;
  useEffect(() => {
    if (expanded) groupRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [expanded]);
  const interactive = Boolean(onActivate || actions);
  const toggle = () => {
    setOwnOpen(!expanded);
    actions?.onOpenChange?.(!expanded);
  };
  return (
    <li
      {...native}
      className={classNames('nv-shape nv-list-item', className)}
      {...data}
      data-interactive={interactive ? '' : undefined}
      data-expanded={expanded ? '' : undefined}
    >
      {interactive ? (
        <button
          type="button"
          className="nv-list-item__button"
          {...(actions
            ? {
                'aria-expanded': expanded,
                'aria-controls': expanded ? groupId : undefined,
                onClick: toggle,
              }
            : { 'aria-haspopup': activatePopup, onClick: onActivate })}
        >
          {children}
          <Icon name={actions ? 'chevronDown' : 'chevron'} />
        </button>
      ) : (
        children
      )}
      {actions && expanded && (
        <div
          ref={groupRef}
          id={groupId}
          role="group"
          aria-label={actions.label}
          className="nv-list-item__actions"
        >
          {actions.items.map((item) => (
            <Button
              key={item.id}
              size="sm"
              surface="glass"
              tone={item.disabled ? 'neutral' : 'cyan'}
              icon={item.icon}
              disabled={item.disabled}
              onClick={item.onSelect}
              data-item={item.id}
            >
              {item.label}
              {item.hint && <span className="nv-list-item__hint">{item.hint}</span>}
            </Button>
          ))}
        </div>
      )}
    </li>
  );
}
