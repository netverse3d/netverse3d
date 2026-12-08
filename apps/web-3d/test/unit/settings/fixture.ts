import { defineCatalog } from '../../../src/settings/catalog.ts';
import type { SettingsStorageArea } from '../../../src/settings/storage.ts';

export const FIXTURE_CATALOG = defineCatalog(2, [
  {
    key: 'graphics.level',
    group: 'graphics',
    kind: 'choice',
    options: ['low', 'medium', 'high'],
    default: 'medium',
    storage: 'device',
    apply: 'immediate',
    label: 'settings.graphics.level.label',
    description: 'settings.graphics.level.description',
  },
  {
    key: 'graphics.bloom',
    group: 'graphics',
    kind: 'toggle',
    default: true,
    storage: 'device',
    apply: 'undoable',
    label: 'settings.graphics.bloom.label',
    description: 'settings.graphics.bloom.description',
  },
  {
    key: 'audio.volume',
    group: 'audio',
    kind: 'range',
    min: 0,
    max: 1,
    step: 0.05,
    default: 0.8,
    storage: 'device',
    apply: 'immediate',
    label: 'settings.audio.volume.label',
    description: 'settings.audio.volume.description',
  },
  {
    key: 'audio.channels',
    group: 'audio',
    kind: 'integer',
    min: 1,
    max: 8,
    step: 1,
    default: 2,
    storage: 'device',
    apply: 'immediate',
    label: 'settings.audio.channels.label',
    description: 'settings.audio.channels.description',
  },
  {
    key: 'privacy.visible',
    group: 'privacy',
    kind: 'toggle',
    default: true,
    storage: 'account',
    apply: 'immediate',
    label: 'settings.privacy.visible.label',
    description: 'settings.privacy.visible.description',
  },
]);

export class MemoryStorage implements SettingsStorageArea {
  readonly entries = new Map<string, string>();

  getItem(key: string): string | null {
    return this.entries.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.entries.set(key, value);
  }
}

export class BlockedStorage implements SettingsStorageArea {
  getItem(): string | null {
    throw new Error('SecurityError');
  }

  setItem(): void {
    throw new Error('QuotaExceededError');
  }
}
