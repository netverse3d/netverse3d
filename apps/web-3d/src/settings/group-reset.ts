import type { SettingValue, SettingValues, SettingsCatalog } from './catalog.ts';

export interface SettingResetChange {
  key: string;
  current: SettingValue;
  default: SettingValue;
}

export interface GroupReset {
  group: string;
  changes: SettingResetChange[];
  defaults: SettingValues;
  snapshot: SettingValues;
}

export function planGroupReset(
  catalog: SettingsCatalog,
  values: SettingValues,
  group: string,
): GroupReset {
  const changes: SettingResetChange[] = [];
  for (const definition of catalog.settings) {
    if (definition.group !== group) continue;
    const current = values[definition.key] ?? definition.default;
    if (!Object.is(current, definition.default)) {
      changes.push({ key: definition.key, current, default: definition.default });
    }
  }
  return {
    group,
    changes,
    defaults: Object.fromEntries(changes.map((change) => [change.key, change.default])),
    snapshot: Object.fromEntries(changes.map((change) => [change.key, change.current])),
  };
}
