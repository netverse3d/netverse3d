import { useState, type HTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { Meter } from './feedback.tsx';
import { Icon, type IconName } from './icon.tsx';
import { MediaImage } from './media.tsx';
import { classNames, splitVariants } from './shared.ts';
import {
  VARIANTS,
  type AvatarVariants,
  type HeadingVariants,
  type PlayerBadgeVariants,
  type PlayerCardVariants,
  type PlayerNameVariants,
  type TextVariants,
} from './variants.generated.ts';

export type HeadingProps = HeadingVariants & Omit<HTMLAttributes<HTMLHeadingElement>, 'style'>;

export function Heading(props: HeadingProps) {
  const { data, rest } = splitVariants(props, VARIANTS.Heading);
  const { className, children, ...native } = rest as HeadingProps;
  const Tag = `h${props.level ?? '2'}` as 'h1' | 'h2' | 'h3';
  return (
    <Tag {...native} className={classNames('nv-heading', className)} {...data}>
      {children}
    </Tag>
  );
}

export type TextProps = TextVariants &
  Omit<HTMLAttributes<HTMLElement>, 'style'> & { as?: 'p' | 'span' | 'strong' | 'time' };

export function Text(props: TextProps) {
  const { data, rest } = splitVariants(props, VARIANTS.Text);
  const { as: Tag = 'p', className, children, ...native } = rest as TextProps;
  return (
    <Tag {...native} className={classNames('nv-text', className)} {...data}>
      {children}
    </Tag>
  );
}

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'style' | 'type'> & {
  label: ReactNode;
  meta?: ReactNode;
};

export function Checkbox({ label, meta, className, ...input }: CheckboxProps) {
  return (
    <label className={classNames('nv-check', className)}>
      <input {...input} type="checkbox" />
      <span className="nv-shape nv-check__box">
        <span className="nv-check__mark" />
      </span>
      {label}
      {meta && <span className="nv-check__meta">{meta}</span>}
    </label>
  );
}

export type AvatarProps = AvatarVariants & {
  label: string;
  src?: string | null;
  initials?: string;
  loading?: boolean;
};

export function Avatar(props: AvatarProps) {
  const { data, rest } = splitVariants(props, VARIANTS.Avatar);
  const { label, src, initials, loading } = rest as AvatarProps;
  const [failed, setFailed] = useState<string | null>(null);
  if (src && failed !== src)
    return (
      <MediaImage
        className="nv-avatar"
        {...data}
        src={src}
        alt={label}
        referrerPolicy="no-referrer"
        onSettle={(state) => setFailed(state === 'failed' ? src : null)}
      />
    );
  if (loading && !src)
    return (
      <span
        className="nv-avatar"
        {...data}
        role="img"
        aria-label={label}
        aria-busy="true"
        data-media="loading"
      />
    );
  return (
    <span
      className="nv-avatar"
      {...data}
      role="img"
      aria-label={label}
      data-initials={initials || undefined}
    >
      {initials && <span aria-hidden="true">{initials}</span>}
    </span>
  );
}

export type PlayerNameProps = PlayerNameVariants & {
  name: ReactNode;
  handle: ReactNode;
  className?: string;
};

export function PlayerName(props: PlayerNameProps) {
  const { data, rest } = splitVariants(props, VARIANTS.PlayerName);
  const { name, handle, className } = rest as PlayerNameProps;
  return (
    <span className={classNames('nv-player-name', className)} {...data}>
      <strong className="nv-player-name__name">{name}</strong>
      <span className="nv-player-name__handle">{handle}</span>
    </span>
  );
}

export type PlayerBadgeProps = PlayerBadgeVariants & {
  name: string;
  level: ReactNode;
  progress: number;
  progressLabel: string;
  className?: string;
};

export function PlayerBadge(props: PlayerBadgeProps) {
  const { data, rest } = splitVariants(props, VARIANTS.PlayerBadge, {
    shape: 'notch',
    tone: 'magenta',
    duo: 'cyan',
    cut: 'sm',
  });
  const { name, level, progress, progressLabel, className } = rest as PlayerBadgeProps;
  return (
    <div className={classNames('nv-shape nv-panel nv-profile', className)} {...data}>
      <div className="nv-profile__row">
        <Avatar label={name} />
        <div className="nv-profile__text">
          <strong>{name}</strong>
          <span className="nv-panel__meta">{level}</span>
          <Meter value={progress} label={progressLabel} />
        </div>
      </div>
    </div>
  );
}

export type PlayerCardProps = PlayerCardVariants &
  Omit<HTMLAttributes<HTMLElement>, 'style' | 'title'> & {
    name: ReactNode;
    handle: ReactNode;
    avatar: AvatarProps;
    facts?: readonly { icon: IconName; label: ReactNode }[];
    actions?: ReactNode;
    note?: ReactNode;
  };

export function PlayerCard(props: PlayerCardProps) {
  const { data, rest } = splitVariants(props, VARIANTS.PlayerCard, {
    shape: 'bevel-all',
    cut: 'lg',
    tone: 'magenta',
    duo: 'cyan',
    surface: 'glass',
  });
  const {
    name,
    handle,
    avatar,
    facts = [],
    actions,
    note,
    className,
    ...native
  } = rest as PlayerCardProps;
  return (
    <article {...native} className={classNames('nv-shape nv-player-card', className)} {...data}>
      <div className="nv-player-card__body">
        <div className="nv-player-card__identity">
          <Avatar {...avatar} />
          <PlayerName size="lg" name={name} handle={handle} />
        </div>
        {facts.length > 0 && (
          <ul className="nv-player-card__facts">
            {facts.map((fact, index) => (
              <li key={index}>
                <Icon name={fact.icon} />
                {fact.label}
              </li>
            ))}
          </ul>
        )}
        {note && <p className="nv-player-card__note">{note}</p>}
        {actions && <div className="nv-player-card__actions">{actions}</div>}
      </div>
    </article>
  );
}
