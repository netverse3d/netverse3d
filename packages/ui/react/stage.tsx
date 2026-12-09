import {
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { IconButton } from './actions.tsx';
import { MediaImage } from './media.tsx';
import { classNames, splitVariants } from './shared.ts';
import { VARIANTS, type CharacterStageVariants } from './variants.generated.ts';

const REVOLUTION_MS = 9000;

export type CharacterTurn = {
  frames: readonly string[];
  label: string;
  hint: ReactNode;
  playLabel: string;
  pauseLabel: string;
  resetLabel: string;
};

export type CharacterStageProps = CharacterStageVariants &
  Omit<HTMLAttributes<HTMLElement>, 'style' | 'title'> & {
    label: string;
    src: string | null;
    emptyLabel: ReactNode;
    pedestal?: boolean;
    turn?: CharacterTurn | null;
  };

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  );
}

function Turntable({ turn, label }: { turn: CharacterTurn; label: string }) {
  const { frames } = turn;
  const canvas = useRef<HTMLCanvasElement>(null);
  const images = useRef<HTMLImageElement[]>([]);
  const drag = useRef<{ x: number; from: number; width: number } | null>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const count = frames.length;
  const angle = Math.round((index / count) * 360) % 360;

  useEffect(() => setPlaying(!prefersReducedMotion()), []);

  useEffect(() => {
    images.current = frames.map((src) => {
      const image = new Image();
      image.src = src;
      return image;
    });
  }, [frames]);

  useEffect(() => {
    const target = canvas.current;
    const image = images.current[index];
    if (!target || !image) return;
    const paint = () => {
      const context = target.getContext('2d');
      if (!context) return;
      target.width = image.naturalWidth;
      target.height = image.naturalHeight;
      context.drawImage(image, 0, 0);
    };
    if (image.complete && image.naturalWidth > 0) paint();
    else image.addEventListener('load', paint, { once: true });
    return () => image.removeEventListener('load', paint);
  }, [index, frames]);

  useEffect(() => {
    if (!playing || count < 2) return;
    let frame = 0;
    let last = performance.now();
    let carried = 0;
    const step = REVOLUTION_MS / count;
    const tick = (now: number) => {
      carried += now - last;
      last = now;
      const moves = Math.floor(carried / step);
      if (moves > 0) {
        carried -= moves * step;
        setIndex((current) => (current + moves) % count);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, count]);

  const turnTo = (next: number) => setIndex(((next % count) + count) % count);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setPlaying(false);
    drag.current = {
      x: event.clientX,
      from: index,
      width: event.currentTarget.getBoundingClientRect().width || 1,
    };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    turnTo(start.from + Math.round(((event.clientX - start.x) / start.width) * count));
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
    };
    if (event.key in moves) {
      setPlaying(false);
      turnTo(index + (moves[event.key] ?? 0));
    } else if (event.key === 'Home') {
      setPlaying(false);
      turnTo(0);
    } else return;
    event.preventDefault();
  };

  return (
    <>
      <div
        className="nv-character-stage__turn"
        role="slider"
        tabIndex={0}
        aria-label={turn.label}
        aria-valuemin={0}
        aria-valuemax={359}
        aria-valuenow={angle}
        aria-valuetext={`${angle}°`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <canvas ref={canvas} aria-label={label} role="img" />
      </div>
      <div className="nv-character-stage__controls">
        <p className="nv-character-stage__hint">{turn.hint}</p>
        <IconButton
          icon={playing ? 'pause' : 'play'}
          label={playing ? turn.pauseLabel : turn.playLabel}
          aria-pressed={playing}
          shape="bevel-all"
          surface="glass"
          onClick={() => setPlaying((current) => !current)}
        />
        <IconButton
          icon="rotateBack"
          label={turn.resetLabel}
          shape="bevel-all"
          surface="glass"
          onClick={() => {
            setPlaying(false);
            turnTo(0);
          }}
        />
      </div>
    </>
  );
}

export function CharacterStage(props: CharacterStageProps) {
  const { data, rest } = splitVariants(props, VARIANTS.CharacterStage, {
    shape: 'bevel-all',
    cut: 'lg',
    tone: 'cyan',
    duo: 'magenta',
    surface: 'solid',
  });
  const { label, src, emptyLabel, pedestal, turn, className, ...native } =
    rest as CharacterStageProps;
  const turning = turn && turn.frames.length > 1 ? turn : null;
  const empty = !turning && !src;
  return (
    <figure {...native} className={classNames('nv-character-stage', className)}>
      <div
        className="nv-shape nv-character-stage__frame"
        {...data}
        data-empty={empty ? '' : undefined}
      >
        {pedestal && <span className="nv-character-stage__pedestal" aria-hidden="true" />}
        {turning ? (
          <Turntable turn={turning} label={label} />
        ) : src ? (
          <MediaImage src={src} alt={label} />
        ) : (
          <p className="nv-character-stage__empty">{emptyLabel}</p>
        )}
      </div>
    </figure>
  );
}
