import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDialoguePlayer,
  type Caption,
  type DialogueMessages,
  type DialogueSelection,
  type DialogueView,
  type VoiceClip,
} from './dialogue-player.ts';

const vi = { assetId: 'greeting-vi', version: 'test-vi' };
const en = { assetId: 'greeting-en', version: 'test-en' };
const captions: Record<string, Caption> = {
  vi: { speaker: 'Chủ tiệm', text: 'Chào bạn!', locale: 'vi' },
  en: { speaker: 'Host', text: 'Hello!', locale: 'en' },
};

const messages: Record<string, DialogueMessages> = {
  vi: {
    speakers: { host: 'Chủ tiệm', guest: 'Khách' },
    subtitles: { greeting: 'Chào bạn!', goodbye: 'Hẹn gặp lại.' },
  },
  en: {
    speakers: { host: 'Host', guest: 'Guest' },
    subtitles: { greeting: 'Hello!', goodbye: 'See you again.' },
  },
};

function fixture() {
  const requests: { clip: VoiceClip; signal: AbortSignal }[] = [];
  const states: (DialogueView | null)[] = [];
  let selection: DialogueSelection = { voiceLocale: 'vi', interfaceLocale: 'vi', subtitles: true };
  let playing: { start: () => void; finish: () => void; fail: (error: Error) => void } | undefined;
  let closed = 0;
  const player = createDialoguePlayer({
    lines: {
      greeting: { speakerId: 'host', subtitleKey: 'greeting', clips: { vi, en } },
      goodbye: { speakerId: 'guest', subtitleKey: 'goodbye', clips: { vi, en } },
      incomplete: { speakerId: 'unknown', subtitleKey: 'greeting', clips: { vi, en } },
    },
    selection: () => selection,
    subtitleMessages: (locale) => messages[locale],
    audio: {
      play: (clip, signal, start) => {
        requests.push({ clip, signal });
        return new Promise<void>((finish, fail) => {
          playing = { start, finish, fail };
        });
      },
      close: async () => {
        closed += 1;
      },
    },
  });
  player.subscribe(() => states.push(player.getSnapshot()));
  function playback() {
    assert.ok(playing);
    return playing;
  }
  return {
    player,
    requests,
    states,
    playback,
    select: (next: DialogueSelection) => {
      selection = next;
    },
    closed: () => closed,
  };
}

test('chỉ yêu cầu clip của câu khi người chơi bắt đầu thoại', async () => {
  const game = fixture();
  assert.deepEqual(game.requests, []);
  const ended = game.player.start('greeting');
  assert.deepEqual(
    game.requests.map(({ clip }) => clip),
    [vi],
  );
  assert.deepEqual(game.player.getSnapshot(), {
    lineId: 'greeting',
    phase: 'loading',
    caption: captions.vi,
  });
  game.playback().start();
  assert.equal(game.player.getSnapshot()?.phase, 'playing');
  game.playback().finish();
  await ended;
  assert.equal(game.player.getSnapshot(), null);
  assert.equal(game.states.length, 3);
});

test('giữ giọng câu đang phát và dùng giọng mới từ câu sau', async () => {
  const game = fixture();
  const first = game.player.start('greeting');
  game.playback().start();
  game.select({ voiceLocale: 'en', interfaceLocale: 'vi', subtitles: true });
  assert.equal(game.requests[0]?.signal.aborted, false);
  assert.deepEqual(game.player.getSnapshot()?.caption, captions.vi);
  game.playback().finish();
  await first;
  const next = game.player.start('greeting');
  assert.deepEqual(
    game.requests.map(({ clip }) => clip),
    [vi, en],
  );
  assert.deepEqual(game.player.getSnapshot()?.caption, captions.vi);
  game.playback().finish();
  await next;
});

test('lỗi tải hoặc từ chối phát giữ phụ đề đang bật', async () => {
  const game = fixture();
  for (const reason of [new Error('Network unavailable'), new Error('Playback denied')]) {
    const ended = game.player.start('greeting');
    game.playback().fail(reason);
    await ended;
    assert.deepEqual(game.player.getSnapshot(), {
      lineId: 'greeting',
      phase: 'unavailable',
      caption: captions.vi,
    });
  }
});

test('bỏ câu huỷ yêu cầu và bỏ qua phản hồi đến muộn', async () => {
  const game = fixture();
  const ended = game.player.start('greeting');
  game.player.skip();
  assert.equal(game.requests[0]?.signal.aborted, true);
  game.playback().start();
  game.playback().finish();
  await ended;
  assert.deepEqual(
    game.states.map((state) => state?.phase ?? null),
    ['loading', null],
  );
});

test('tắt phụ đề và dọn trình phát sau khi rời điểm tương tác', async () => {
  const game = fixture();
  game.select({ voiceLocale: 'vi', interfaceLocale: 'en', subtitles: false });
  const ended = game.player.start('greeting');
  assert.equal(game.player.getSnapshot()?.caption, null);
  await game.player.dispose();
  assert.equal(game.closed(), 1);
  assert.equal(game.requests[0]?.signal.aborted, true);
  game.playback().finish();
  await ended;
  assert.equal(game.player.getSnapshot(), null);
});

test('tra tên người nói và lời phụ đề theo từng khoá của gói đang dùng', async () => {
  const game = fixture();
  game.select({ voiceLocale: 'vi', interfaceLocale: 'en', subtitles: true });
  const ended = game.player.start('goodbye');
  assert.equal(game.requests[0]?.clip.assetId, 'greeting-vi');
  assert.deepEqual(game.player.getSnapshot()?.caption, {
    speaker: 'Guest',
    text: 'See you again.',
    locale: 'en',
  });
  game.playback().finish();
  await ended;
  const incomplete = game.player.start('incomplete');
  assert.equal(game.player.getSnapshot()?.caption, null);
  game.playback().finish();
  await incomplete;
});
