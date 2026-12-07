import { Text } from './content.tsx';

export type SubtitleProps = {
  speaker?: string;
  text?: string;
  lang?: string;
};

export function Subtitle({ speaker, text, lang }: SubtitleProps) {
  return (
    <div className="nv-subtitle" role="status" aria-atomic="true" lang={lang} dir="auto">
      {text && (
        <>
          {speaker && <Text variant="meta">{speaker}</Text>}
          <Text>{text}</Text>
        </>
      )}
    </div>
  );
}
