import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  AVATAR_PRESET_IDS,
  assignedAvatarPreset,
  avatarPresetMediaId,
} from '../../../../src/common/avatars/avatar-presets';

const PRESETS_FILE = join(__dirname, '../../../../../game-assets/avatar-presets.json');

describe('ảnh đại diện vẽ sẵn dùng chung', () => {
  it('danh sách mã trùng bộ ảnh sinh ở game-assets', () => {
    const { presets } = JSON.parse(readFileSync(PRESETS_FILE, 'utf8')) as {
      presets: { id: string }[];
    };
    expect(AVATAR_PRESET_IDS).toEqual(presets.map(({ id }) => id));
  });

  it('mã media là UUID v5 cố định theo mã ảnh', () => {
    expect(avatarPresetMediaId('preset-01')).toBe(avatarPresetMediaId('preset-01'));
    expect(avatarPresetMediaId('preset-01')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(new Set(AVATAR_PRESET_IDS.map(avatarPresetMediaId)).size).toBe(AVATAR_PRESET_IDS.length);
  });

  it('cùng tài khoản luôn được gán cùng một ảnh, nhiều tài khoản rải đều bộ ảnh', () => {
    const account = '0b6f2f0e-2d5c-4d8e-9a43-3c1f5b7e8a10';
    expect(assignedAvatarPreset(account)).toBe(assignedAvatarPreset(account));
    const counts = new Map<string, number>();
    for (let index = 0; index < 2400; index += 1) {
      const id = `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
      const preset = assignedAvatarPreset(id);
      counts.set(preset, (counts.get(preset) ?? 0) + 1);
    }
    expect([...counts.keys()].sort()).toEqual([...AVATAR_PRESET_IDS].sort());
    expect(Math.min(...counts.values())).toBeGreaterThan(50);
  });
});
