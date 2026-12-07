import {
  defaultSettingValues,
  findSetting,
  isAllowedSettingValue,
  type SettingValue,
  type SettingsCatalog,
} from './catalog.ts';

export type SettingsStorageArea = Pick<Storage, 'getItem' | 'setItem'>;

export const SETTINGS_STORAGE_PREFIX = 'netverse.settings.';

export function settingStorageKey(key: string): string {
  return `${SETTINGS_STORAGE_PREFIX}${key}`;
}

export function browserSettingsStorage(): SettingsStorageArea | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readStored(area: SettingsStorageArea, key: string): unknown {
  try {
    const raw = area.getItem(settingStorageKey(key));
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function storedValue(stored: unknown, version: number): unknown {
  if (typeof stored !== 'object' || stored === null) return undefined;
  const entry = stored as { version?: unknown; value?: unknown };
  return entry.version === version ? entry.value : undefined;
}

export function readDeviceSettings(
  catalog: SettingsCatalog,
  area: SettingsStorageArea | null,
): Record<string, SettingValue> {
  const values = defaultSettingValues(catalog);
  if (!area) return values;
  for (const definition of catalog.settings) {
    if (definition.storage !== 'device') continue;
    const value = storedValue(readStored(area, definition.key), catalog.version);
    if (isAllowedSettingValue(definition, value)) values[definition.key] = value;
  }
  return values;
}

export function writeDeviceSetting(
  catalog: SettingsCatalog,
  area: SettingsStorageArea | null,
  key: string,
  value: SettingValue,
): boolean {
  const definition = findSetting(catalog, key);
  if (!area || definition?.storage !== 'device' || !isAllowedSettingValue(definition, value)) {
    return false;
  }
  try {
    area.setItem(settingStorageKey(key), JSON.stringify({ version: catalog.version, value }));
    return true;
  } catch {
    return false;
  }
}
