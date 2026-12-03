import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { kitByName, kitNameOf, modelUrl, PILOT_MODEL } from './model-source.mjs';

const config = JSON.parse(readFileSync(new URL('../assets.config.json', import.meta.url)));

test('nạp bộ, nhân vật và mô hình thử theo tên đã khai', () => {
  const kit = kitByName(config, 'street-parts');
  assert.equal(
    modelUrl(kit.file, { config, base: '/assets' }),
    '/assets/exported/street-parts.glb',
  );
  assert.equal(
    modelUrl(config.character.file, { config, base: '/assets' }),
    '/assets/exported/player.glb',
  );
  assert.equal(
    modelUrl(PILOT_MODEL.sidewalkBot, { config, base: '/assets' }),
    '/assets/library/models/bot-d1.glb',
  );
});

test('từ chối mô hình chưa đăng ký', () => {
  assert.throws(() => modelUrl('unknown.glb', { config, base: '/assets' }), /unknown/);
});

test('tìm bộ theo tên và trả undefined nếu không có', () => {
  assert.equal(kitByName(config, 'street-parts')?.file, 'street-parts.glb');
  assert.equal(kitByName(config, 'missing'), undefined);
});

test('lấy tên bộ từ tên tệp mô hình và giữ nguyên tên không có đuôi', () => {
  assert.equal(kitNameOf('landmark-parts.glb'), 'landmark-parts');
  assert.equal(kitNameOf('street-parts.glb'), 'street-parts');
  assert.equal(kitNameOf('landmark-parts'), 'landmark-parts');
});
