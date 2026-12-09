import {
  normalizeUsername,
  usernameProblem,
} from '../../../../../src/modules/identity/domain/username';

const RESERVED = ['admin', 'netverse', 'support'];

describe('quy tắc username', () => {
  it('chuẩn hoá về chữ thường và bỏ khoảng trắng hai đầu', () => {
    expect(normalizeUsername('  BaoDHG ')).toBe('baodhg');
  });

  it.each(['bao', 'baodhg', 'bao.dhg', 'bao_dhg_2026', 'a'.repeat(20)])('chấp nhận %s', (name) => {
    expect(usernameProblem(name, RESERVED)).toBeNull();
  });

  it.each([
    ['quá ngắn', 'ab'],
    ['quá dài', 'a'.repeat(21)],
    ['bắt đầu bằng số', '1bao'],
    ['bắt đầu bằng dấu chấm', '.bao'],
    ['có dấu tiếng Việt', 'bảo'],
    ['có gạch ngang', 'bao-dhg'],
    ['có khoảng trắng', 'bao dhg'],
    ['có chữ hoa chưa chuẩn hoá', 'Bao'],
  ])('từ chối tên %s', (_case, name) => {
    expect(usernameProblem(name, RESERVED)).toBe('invalid');
  });

  it('từ chối tên trong danh sách cấm', () => {
    expect(usernameProblem('admin', RESERVED)).toBe('reserved');
    expect(usernameProblem('support', RESERVED)).toBe('reserved');
  });
});
