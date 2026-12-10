import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';
import { classNames } from './shared.ts';

export type MediaState = 'loading' | 'ready' | 'failed';

export function useMediaState(src: string | null | undefined) {
  const [state, setState] = useState<{ src: string | null | undefined; value: MediaState }>({
    src,
    value: 'loading',
  });
  const current = state.src === src ? state.value : 'loading';
  if (state.src !== src) setState({ src, value: 'loading' });
  const settle = (value: MediaState) => setState({ src, value });
  return [current, settle] as const;
}

export type MediaImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'style' | 'src'> & {
  src: string;
  onSettle?: (state: MediaState) => void;
};

export function MediaImage({
  src,
  onSettle,
  onLoad,
  onError,
  className,
  ...image
}: MediaImageProps) {
  const [state, settle] = useMediaState(src);
  const element = useRef<HTMLImageElement>(null);
  const report = (value: MediaState) => {
    settle(value);
    onSettle?.(value);
  };
  useEffect(() => {
    const node = element.current;
    if (node?.complete) report(node.naturalWidth > 0 ? 'ready' : 'failed');
  }, [src]);
  return (
    <img
      {...image}
      className={classNames('nv-media', className)}
      ref={element}
      src={src}
      data-media={state}
      onLoad={(event) => {
        report('ready');
        onLoad?.(event);
      }}
      onError={(event) => {
        report('failed');
        onError?.(event);
      }}
    />
  );
}
