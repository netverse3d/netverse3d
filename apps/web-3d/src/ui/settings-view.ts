import { INTERFACE_LANGUAGE } from '../settings/catalog.ts';
import type {
  SettingDefinition,
  SettingValue,
  SettingValues,
  SettingsCatalog,
} from '../settings/catalog.ts';
import { planGroupReset } from '../settings/group-reset.ts';
import { isInterfaceLocale, localeCatalog } from './text/locale-catalog.ts';
import type { Messages } from './text/message-types.ts';

export type SettingControl = 'switch' | 'segmented' | 'select' | 'slider' | 'stepper';
export type SettingsGroupKey = keyof Messages['settings']['groups'];
export type SettingsMessages = Messages['settings'];

export interface SettingsGroupView {
  key: SettingsGroupKey;
  locked: boolean;
}

export interface ResetRow {
  key: string;
  label: string;
  current: string;
  default: string;
}

const MOST_SEGMENTS = 4;

export const SETTINGS_GROUP_ORDER: readonly SettingsGroupKey[] = [
  'graphics',
  'interface',
  'audio',
  'controls',
  'voice',
  'sharing',
  'privacy',
  'notices',
];

export function controlFor(definition: SettingDefinition): SettingControl {
  switch (definition.kind) {
    case 'toggle':
      return 'switch';
    case 'choice':
      return definition.options.length <= MOST_SEGMENTS ? 'segmented' : 'select';
    case 'range':
      return 'slider';
    case 'integer':
      return 'stepper';
  }
}

export function settingsGroups(catalog: SettingsCatalog): SettingsGroupView[] {
  const built = new Set(catalog.settings.map((definition) => definition.group));
  return SETTINGS_GROUP_ORDER.map((key) => ({ key, locked: !built.has(key) }));
}

export function settingText(text: SettingsMessages, key: string): string {
  return text.strings[key] ?? key;
}

export function optionText(
  text: SettingsMessages,
  definition: SettingDefinition,
  option: string,
): string {
  if (definition.key === INTERFACE_LANGUAGE && isInterfaceLocale(option)) {
    return localeCatalog[option].label;
  }
  return text.options[definition.key]?.[option] ?? option;
}

export function valueText(
  text: SettingsMessages,
  number: Intl.NumberFormat,
  definition: SettingDefinition,
  value: SettingValue,
): string {
  if (typeof value === 'boolean') return value ? text.on : text.off;
  if (typeof value === 'string') return optionText(text, definition, value);
  return number.format(value);
}

export function resetRows(
  text: SettingsMessages,
  number: Intl.NumberFormat,
  catalog: SettingsCatalog,
  values: SettingValues,
  group: string,
): ResetRow[] {
  return planGroupReset(catalog, values, group).changes.flatMap((change) => {
    const definition = catalog.settings.find((candidate) => candidate.key === change.key);
    if (!definition) return [];
    return [
      {
        key: change.key,
        label: settingText(text, definition.label),
        current: valueText(text, number, definition, change.current),
        default: valueText(text, number, definition, change.default),
      },
    ];
  });
}
