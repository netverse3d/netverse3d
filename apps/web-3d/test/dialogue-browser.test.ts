import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import test from 'node:test';
import ts from 'typescript';
import { findChrome, launchChrome } from '../../../scripts/browser/cdp.mjs';

const source = new URL('../src/ui/dialogue/', import.meta.url);
const modules = new Map(
  ['dialogue-player.ts', 'dialogue-audio.ts'].map((name) => [
    `/${name}`,
    ts.transpileModule(readFileSync(new URL(name, source), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText,
  ]),
);

function sample(frequency: number) {
  const rate = 8000;
  const length = rate * 2;
  const wave = Buffer.alloc(44 + length);
  wave.write('RIFF');
  wave.writeUInt32LE(36 + length, 4);
  wave.write('WAVEfmt ', 8);
  wave.writeUInt32LE(16, 16);
  wave.writeUInt16LE(1, 20);
  wave.writeUInt16LE(1, 22);
  wave.writeUInt32LE(rate, 24);
  wave.writeUInt32LE(rate * 2, 28);
  wave.writeUInt16LE(2, 32);
  wave.writeUInt16LE(16, 34);
  wave.write('data', 36);
  wave.writeUInt32LE(length, 40);
  for (let i = 0; i < rate; i += 1) {
    wave.writeInt16LE(
      Math.round(2000 * Math.sin((2 * Math.PI * frequency * i) / rate)),
      44 + i * 2,
    );
  }
  return wave;
}

const fixture = `<!doctype html>
  <meta charset="utf-8">
  <button id="speak">Nói</button>
  <button id="english">Chuyển giọng</button>
  <button id="skip">Bỏ qua</button>
  <output></output>
  <script type="module">
    import { createDialogueAudio } from '/dialogue-audio.ts';
    import { createDialoguePlayer } from '/dialogue-player.ts';
    let voiceLocale = 'vi';
    const greeting = {
      speakerId: 'host',
      subtitleKey: 'hello',
      clips: {
        vi: { assetId: 'vi', version: 'fixture' },
        en: { assetId: 'en', version: 'fixture' },
      },
    };
    const captions = {
      vi: { speakers: { host: 'Chủ tiệm' }, subtitles: { hello: 'Chào bạn!' } },
      en: { speakers: { host: 'Host' }, subtitles: { hello: 'Hello!' } },
    };
    const audio = createDialogueAudio(({ assetId, version }) => '/' + assetId + '-' + version + '.wav');
    const player = createDialoguePlayer({
      lines: { greeting },
      selection: () => ({ voiceLocale, interfaceLocale: 'vi', subtitles: true }),
      subtitleMessages: (locale) => captions[locale],
      audio,
    });
    const output = document.querySelector('output');
    player.subscribe(() => {
      const view = player.getSnapshot();
      output.value = view?.caption?.text ?? '';
      document.body.dataset.phase = view?.phase ?? 'idle';
    });
    document.querySelector('#speak').addEventListener('click', () => {
      document.body.dataset.playbackSettled = 'false';
      void player.start('greeting').then(() => { document.body.dataset.playbackSettled = 'true'; });
    });
    document.querySelector('#skip').addEventListener('click', () => player.skip());
    document.querySelector('#english').addEventListener('click', () => { voiceLocale = 'en'; });
    document.body.dataset.phase = 'idle';
  </script>`;

test('Chrome chỉ tải clip được yêu cầu và giữ phụ đề khi clip lỗi', async (context) => {
  if (!findChrome()) {
    context.skip('không tìm thấy Chrome, đặt CHROME_PATH để chạy');
    return;
  }
  const requests: string[] = [];
  let fail = false;
  const clips = new Map([
    ['/vi-fixture.wav', sample(440)],
    ['/en-fixture.wav', sample(510)],
  ]);
  const server = createServer((request, response) => {
    const path = request.url ?? '/';
    const script = modules.get(path);
    if (script) {
      response.writeHead(200, { 'Content-Type': 'text/javascript' }).end(script);
      return;
    }
    const clip = clips.get(path);
    if (clip) {
      requests.push(path);
      if (fail) response.writeHead(503, { 'Cache-Control': 'no-store' }).end();
      else
        response
          .writeHead(200, { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' })
          .end(clip);
      return;
    }
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(fixture);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  context.after(() => {
    server.close();
  });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const browser = await launchChrome({ width: 390, height: 844 });
  context.after(() => browser.close());

  async function click(id: string) {
    const position = (await browser.evaluate(`(() => {
      const rect = document.querySelector('#${id}').getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`)) as { x: number; y: number };
    await browser.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      button: 'left',
      clickCount: 1,
      ...position,
    });
    await browser.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      button: 'left',
      clickCount: 1,
      ...position,
    });
  }

  await browser.openPage(`http://127.0.0.1:${address.port}/`);
  await browser.waitFor("document.body.dataset.phase === 'idle'");
  assert.deepEqual(requests, []);
  await click('speak');
  await browser.waitFor("document.body.dataset.phase === 'playing'");
  await click('english');
  assert.deepEqual(requests, ['/vi-fixture.wav']);
  assert.equal(await browser.evaluate("document.querySelector('output').value"), 'Chào bạn!');
  await browser.waitFor("document.body.dataset.phase === 'idle'");

  await click('speak');
  await browser.waitFor("document.body.dataset.phase === 'playing'");
  assert.deepEqual(requests, ['/vi-fixture.wav', '/en-fixture.wav']);
  assert.equal(await browser.evaluate("document.querySelector('output').value"), 'Chào bạn!');
  await browser.waitFor("document.body.dataset.phase === 'idle'");

  fail = true;
  await click('speak');
  await browser.waitFor("document.body.dataset.phase === 'unavailable'");
  assert.deepEqual(requests, ['/vi-fixture.wav', '/en-fixture.wav', '/en-fixture.wav']);
  assert.equal(await browser.evaluate("document.querySelector('output').value"), 'Chào bạn!');

  await browser.evaluate(`AudioContext.prototype.resume = () => {
    document.body.dataset.playbackDenied = 'true';
    return Promise.reject(new DOMException('Playback denied', 'NotAllowedError'));
  }`);
  const requestCount = requests.length;
  await click('speak');
  await browser.waitFor(
    "document.body.dataset.playbackDenied === 'true' && document.body.dataset.phase === 'unavailable'",
  );
  assert.equal(requests.length, requestCount);
  assert.equal(await browser.evaluate("document.querySelector('output').value"), 'Chào bạn!');

  await browser.evaluate('AudioContext.prototype.resume = () => new Promise(() => {})');
  await click('speak');
  await browser.waitFor("document.body.dataset.phase === 'loading'");
  await click('skip');
  await browser.waitFor(
    "document.body.dataset.phase === 'idle' && document.body.dataset.playbackSettled === 'true'",
  );
  assert.equal(requests.length, requestCount);
  assert.equal(await browser.evaluate("document.querySelector('output').value"), '');
});
