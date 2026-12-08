import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SETTINGS_CATALOG, defineCatalog } from '../../../src/settings/catalog.ts';
import {
  SETTINGS_GROUP_ORDER,
  controlFor,
  optionText,
  resetRows,
  settingText,
  settingsGroups,
} from '../../../src/ui/settings-view.ts';
import { createLocaleFormatters } from '../../../src/ui/text/locale-messages.ts';
import { en } from '../../../src/ui/text/en.ts';
import { vi } from '../../../src/ui/text/vi.ts';
import { FIXTURE_CATALOG } from '../settings/fixture.ts';

const viText = vi.settings;
const viFormat = createLocaleFormatters('vi-VN');
const enFormat = createLocaleFormatters('en');

function definition(key: string) {
  const found = FIXTURE_CATALOG.settings.find((candidate) => candidate.key === key);
  assert.ok(found);
  return found;
}

test('kiểu giá trị quyết định ô điều khiển theo bảng của ADR-0071', () => {
  assert.equal(controlFor(definition('graphics.bloom')), 'switch');
  assert.equal(controlFor(definition('graphics.level')), 'segmented');
  assert.equal(controlFor(definition('audio.volume')), 'slider');
  assert.equal(controlFor(definition('audio.channels')), 'stepper');
  const many = defineCatalog(1, [
    {
      key: 'graphics.preset',
      group: 'graphics',
      kind: 'choice',
      options: ['a', 'b', 'c', 'd', 'e'],
      default: 'a',
      storage: 'device',
      apply: 'immediate',
      label: 'x',
      description: 'y',
    },
  ]);
  assert.equal(controlFor(many.settings[0]), 'select');
});

test('mức chất lượng bốn lựa chọn hiện bằng ô chọn nhiều đoạn', () => {
  assert.equal(controlFor(SETTINGS_CATALOG.settings[0]), 'segmented');
});

test('chỉ nhóm có mục trong sổ mở được, nhóm chưa làm bị khoá', () => {
  const groups = settingsGroups(SETTINGS_CATALOG);
  assert.deepEqual(
    groups.map((group) => group.key),
    SETTINGS_GROUP_ORDER,
  );
  assert.deepEqual(
    groups.filter((group) => !group.locked).map((group) => group.key),
    ['graphics', 'interface'],
  );
  assert.equal(groups[0]?.key, 'graphics');
});

test('mọi nhãn, mô tả và lựa chọn của sổ đều có chữ trong cả tiếng Việt và tiếng Anh', () => {
  for (const text of [vi.settings, en.settings]) {
    for (const setting of SETTINGS_CATALOG.settings) {
      assert.ok(text.strings[setting.label], setting.label);
      assert.ok(text.strings[setting.description], setting.description);
      assert.ok(setting.group in text.groups, setting.group);
      if (setting.kind === 'choice') {
        for (const option of setting.options) {
          assert.notEqual(optionText(text, setting, option), option, `${setting.key}.${option}`);
        }
      }
    }
  }
});

test('hộp xác nhận liệt kê giá trị hiện tại và mặc định của nhóm', () => {
  assert.deepEqual(
    resetRows(
      viText,
      viFormat.number,
      SETTINGS_CATALOG,
      { 'graphics.quality': 'high' },
      'graphics',
    ),
    [
      {
        key: 'graphics.quality',
        label: 'Mức chất lượng',
        current: 'Cao',
        default: 'Tự động',
      },
    ],
  );
  assert.deepEqual(
    resetRows(
      viText,
      viFormat.number,
      SETTINGS_CATALOG,
      { 'graphics.quality': 'auto' },
      'graphics',
    ),
    [],
  );
  assert.deepEqual(
    resetRows(
      en.settings,
      enFormat.number,
      SETTINGS_CATALOG,
      { 'graphics.quality': 'high' },
      'graphics',
    ).map((row) => [row.label, row.current, row.default]),
    [['Quality', 'High', 'Auto']],
  );
});

test('hộp xác nhận chỉ liệt kê mục của nhóm đang khôi phục', () => {
  const rows = resetRows(
    viText,
    viFormat.number,
    FIXTURE_CATALOG,
    { 'graphics.level': 'low', 'audio.volume': 0.2, 'graphics.bloom': false },
    'audio',
  );
  assert.deepEqual(
    rows.map((row) => [row.key, row.current, row.default]),
    [['audio.volume', '0,2', '0,8']],
  );
});

test('chữ của bảng Cài đặt không dùng dấu chấm giữa làm dấu ngăn', () => {
  for (const [text, format] of [
    [vi.settings, viFormat],
    [en.settings, enFormat],
  ] as const) {
    const texts = JSON.stringify(text) + settingText(text, 'settings.graphics.quality.description');
    assert.doesNotMatch(texts, /[·•]/);
    assert.doesNotMatch(
      [
        format.format(text.reset, { count: 2 }),
        format.format(text.resetDone, { count: 2 }),
        format.format(text.confirmTitle, { group: text.groups.graphics.label }),
      ].join(),
      /[·•]/,
    );
  }
});
