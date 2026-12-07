import type { DialogueAudio, VoiceClip } from './dialogue-player.ts';

type ResolveVoiceClip = (
  clip: VoiceClip,
  signal: AbortSignal,
) => string | URL | Promise<string | URL>;

function untilAborted<T>(pending: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const remove = () => signal.removeEventListener('abort', abort);
    const abort = () => {
      remove();
      reject(signal.reason);
    };
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
    void pending.then(
      (value) => {
        remove();
        resolve(value);
      },
      (error: unknown) => {
        remove();
        reject(error);
      },
    );
  });
}

async function playBuffer(
  context: AudioContext,
  buffer: AudioBuffer,
  signal: AbortSignal,
  started: () => void,
) {
  signal.throwIfAborted();
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  let playing = false;
  try {
    const playback = new Promise<void>((resolve) => {
      source.onended = () => {
        playing = false;
        resolve();
      };
      source.start();
      playing = true;
      started();
    });
    await untilAborted(playback, signal);
  } finally {
    source.onended = null;
    if (playing) source.stop();
    source.disconnect();
  }
}

export function createDialogueAudio(resolveClip: ResolveVoiceClip): DialogueAudio {
  let context: AudioContext | null = null;
  return {
    async play(clip, signal, started) {
      signal.throwIfAborted();
      const active = (context ??= new AudioContext());
      await untilAborted(active.resume(), signal);
      signal.throwIfAborted();

      const path = await untilAborted(Promise.resolve(resolveClip(clip, signal)), signal);
      signal.throwIfAborted();
      const response = await fetch(path, { signal });
      if (!response.ok) throw new Error(`Could not load voice clip (HTTP ${response.status})`);
      const bytes = await response.arrayBuffer();
      signal.throwIfAborted();
      const buffer = await untilAborted(active.decodeAudioData(bytes), signal);
      await playBuffer(active, buffer, signal, started);
    },
    async close() {
      const active = context;
      context = null;
      if (active) await active.close();
    },
  };
}
