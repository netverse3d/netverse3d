export type VoiceClip = Readonly<{ assetId: string; version: string }>;
export type DialogueLine = Readonly<{
  speakerId: string;
  subtitleKey: string;
  clips: Readonly<Record<string, VoiceClip>>;
}>;
export type Caption = Readonly<{ speaker: string; text: string; locale: string }>;
export type DialogueMessages = Readonly<{
  speakers: Readonly<Record<string, string>>;
  subtitles: Readonly<Record<string, string>>;
}>;
export type DialogueSelection = Readonly<{
  voiceLocale: string;
  interfaceLocale: string;
  subtitles: boolean;
}>;
export type DialogueAudio = Readonly<{
  play: (clip: VoiceClip, signal: AbortSignal, started: () => void) => Promise<void>;
  close: () => Promise<void>;
}>;
export type DialogueView = Readonly<{
  lineId: string;
  phase: 'loading' | 'playing' | 'unavailable';
  caption: Caption | null;
}>;

type PlayerOptions = Readonly<{
  lines: Readonly<Record<string, DialogueLine>>;
  selection: () => DialogueSelection;
  subtitleMessages: (locale: string) => DialogueMessages | undefined;
  audio: DialogueAudio;
}>;

function captionFromPack(
  line: DialogueLine,
  locale: string,
  messages?: DialogueMessages,
): Caption | null {
  if (
    !messages ||
    !Object.hasOwn(messages.speakers, line.speakerId) ||
    !Object.hasOwn(messages.subtitles, line.subtitleKey)
  )
    return null;
  const speaker = messages.speakers[line.speakerId];
  const text = messages.subtitles[line.subtitleKey];
  return speaker && text ? { speaker, text, locale } : null;
}

export function createDialoguePlayer({ lines, selection, subtitleMessages, audio }: PlayerOptions) {
  let active: AbortController | null = null;
  let view: DialogueView | null = null;
  let disposed = false;
  const listeners = new Set<() => void>();

  function publish(next: DialogueView | null) {
    if (view === next) return;
    view = next;
    for (const listen of listeners) listen();
  }

  function cancelActive() {
    const previous = active;
    active = null;
    previous?.abort();
  }

  function skip() {
    cancelActive();
    publish(null);
  }

  async function start(lineId: string) {
    if (disposed || !Object.hasOwn(lines, lineId)) return;
    const line = lines[lineId];
    if (!line) return;
    const { voiceLocale, interfaceLocale, subtitles } = selection();
    const clip = Object.hasOwn(line.clips, voiceLocale) ? line.clips[voiceLocale] : undefined;
    const caption = subtitles
      ? captionFromPack(line, interfaceLocale, subtitleMessages(interfaceLocale))
      : null;
    cancelActive();
    if (!clip) {
      publish({ lineId, phase: 'unavailable', caption });
      return;
    }

    const controller = new AbortController();
    active = controller;
    publish({ lineId, phase: 'loading', caption });
    if (controller.signal.aborted) return;

    try {
      await audio.play(clip, controller.signal, () => {
        if (active === controller) publish({ lineId, phase: 'playing', caption });
      });
      if (active === controller) {
        active = null;
        publish(null);
      }
    } catch {
      if (active === controller) {
        active = null;
        publish({ lineId, phase: 'unavailable', caption });
      }
    }
  }

  return {
    getSnapshot: () => view,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start,
    skip,
    async dispose() {
      if (disposed) return;
      disposed = true;
      skip();
      listeners.clear();
      await audio.close();
    },
  };
}

export type DialoguePlayer = ReturnType<typeof createDialoguePlayer>;
