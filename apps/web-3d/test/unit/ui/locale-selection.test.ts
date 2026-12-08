import assert from 'node:assert/strict';
import test from 'node:test';
import { createLocaleSelection, type LocaleResult } from '../../../src/ui/text/locale-selection.ts';

test('chỉ áp và lưu lựa chọn cuối khi gói ngôn ngữ tải xong', async () => {
  let finishEnglish!: (messages: string) => void;
  const load = (locale: string) =>
    locale === 'en'
      ? new Promise<string>((resolve) => {
          finishEnglish = resolve;
        })
      : Promise.resolve('Tiếng Việt');
  const selection = createLocaleSelection(load);
  const saved: string[] = [];
  const ready: string[] = [];
  const report = (result: LocaleResult<string, string>) => {
    if (result.phase !== 'ready') return;
    ready.push(result.locale);
    result.apply?.(result.locale);
  };
  const apply = (locale: string) => saved.push(locale);
  const pending = selection.request('en', report, apply);
  assert.equal(saved.length, 0);
  await selection.request('vi', report, apply);
  finishEnglish('English');
  await pending;
  assert.deepEqual(ready, ['vi']);
  assert.deepEqual(saved, ['vi']);
});

test('gói lỗi giữ lựa chọn cũ và cho phép yêu cầu lại', async () => {
  let attempts = 0;
  const selection = createLocaleSelection(async () => {
    if (attempts++ === 0) throw new Error('Unavailable');
    return 'English';
  });
  const states: string[] = [];
  const saved: string[] = [];
  const report = (result: LocaleResult<string, string>) => {
    states.push(result.phase);
    if (result.phase === 'ready') result.apply?.(result.locale);
  };
  const apply = (locale: string) => saved.push(locale);
  await selection.request('en', report, apply);
  assert.deepEqual(states, ['loading', 'error']);
  assert.equal(saved.length, 0);
  await selection.request('en', report, apply);
  assert.deepEqual(states, ['loading', 'error', 'loading', 'ready']);
  assert.deepEqual(saved, ['en']);
});
