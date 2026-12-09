import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  fromAvailability,
  localCheck,
  normalizeUsername,
  suggestionCandidates,
  suggestUsername,
} from '../../../src/ui/username-check.ts';

test('chuẩn hoá username về chữ thường, bỏ khoảng trắng hai đầu', () => {
  assert.equal(normalizeUsername('  BaoDHG '), 'baodhg');
});

test('ô trống không gọi kiểm tên', () => {
  assert.deepEqual(localCheck('   '), { kind: 'empty' });
});

test('tên sai quy tắc bị chặn ngay trên máy, không gọi kiểm tên', () => {
  for (const name of ['ab', '1bao', 'bảo', 'bao-dhg', 'a'.repeat(21)]) {
    assert.deepEqual(localCheck(name), { kind: 'invalid' }, name);
  }
});

test('tên đúng quy tắc chuyển sang kiểm với máy chủ bằng dạng chữ thường', () => {
  assert.deepEqual(localCheck('Bao.DHG_1'), { kind: 'checking', username: 'bao.dhg_1' });
});

test('kết quả của máy chủ thành trạng thái có thể dùng hoặc không, kèm lý do', () => {
  assert.deepEqual(fromAvailability({ username: 'bao', available: true, reason: null }), {
    kind: 'available',
    username: 'bao',
  });
  assert.deepEqual(fromAvailability({ username: 'bao', available: false, reason: 'held' }), {
    kind: 'unavailable',
    username: 'bao',
    reason: 'held',
  });
});

test('gợi ý username từ tên hiển thị: bỏ dấu, viết thường, nối bằng dấu chấm', () => {
  assert.equal(suggestUsername('Đỗ Hoàng Gia Bảo'), 'do.hoang.gia.bao');
  assert.equal(suggestUsername('  Nguyễn   Văn-An  '), 'nguyen.van.an');
});

test('gợi ý username cắt còn tối đa 20 ký tự và không kết thúc bằng dấu chấm', () => {
  const suggestion = suggestUsername('Trương Nguyễn Thiên Phúc Khang');
  assert.ok(suggestion.length <= 20, suggestion);
  assert.ok(!suggestion.endsWith('.'), suggestion);
  assert.deepEqual(localCheck(suggestion), { kind: 'checking', username: suggestion });
});

test('tên hiển thị không tạo được username hợp lệ thì không gợi ý', () => {
  for (const name of ['', '   ', '123', '😀😀', 'A']) assert.equal(suggestUsername(name), '', name);
  assert.equal(suggestUsername('2024 Bảo'), 'bao');
});

test('tên gợi ý bị trùng thì thử thêm số, vẫn giữ tối đa 20 ký tự', () => {
  assert.deepEqual(suggestionCandidates('bao'), ['bao', 'bao2', 'bao3', 'bao4', 'bao5']);
  const long = suggestionCandidates('a'.repeat(20));
  assert.ok(long.every((name) => name.length <= 20));
  assert.equal(long[1], `${'a'.repeat(19)}2`);
  assert.deepEqual(suggestionCandidates(''), []);
});
