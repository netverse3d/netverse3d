export type SettingStorage = 'device' | 'account';

export type SettingApply = 'immediate' | 'undoable';

export type SettingValue = boolean | string | number;

export type SettingValues = Readonly<Record<string, SettingValue>>;

interface SettingBase {
  readonly key: string;
  readonly group: string;
  readonly storage: SettingStorage;
  readonly apply: SettingApply;
  readonly label: string;
  readonly description: string;
}

export interface ToggleSetting extends SettingBase {
  readonly kind: 'toggle';
  readonly default: boolean;
}

export interface ChoiceSetting extends SettingBase {
  readonly kind: 'choice';
  readonly options: readonly string[];
  readonly default: string;
}

export interface RangeSetting extends SettingBase {
  readonly kind: 'range';
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly default: number;
}

export interface IntegerSetting extends SettingBase {
  readonly kind: 'integer';
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly default: number;
}

export type SettingDefinition = ToggleSetting | ChoiceSetting | RangeSetting | IntegerSetting;

export type SettingKind = SettingDefinition['kind'];

export interface SettingsCatalog<
  S extends readonly SettingDefinition[] = readonly SettingDefinition[],
> {
  readonly version: number;
  readonly settings: S;
}

export type SettingKey<C extends SettingsCatalog> = C['settings'][number]['key'];

export type DefinitionValue<D> = D extends { kind: 'toggle' }
  ? boolean
  : D extends { kind: 'choice'; options: readonly (infer O)[] }
    ? O
    : number;

export type SettingValueOf<C extends SettingsCatalog, K extends SettingKey<C>> = DefinitionValue<
  Extract<C['settings'][number], { key: K }>
>;

export function isAllowedSettingValue(
  definition: SettingDefinition,
  value: unknown,
): value is SettingValue {
  switch (definition.kind) {
    case 'toggle':
      return typeof value === 'boolean';
    case 'choice':
      return typeof value === 'string' && definition.options.includes(value);
    case 'range':
      return (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        value >= definition.min &&
        value <= definition.max
      );
    case 'integer':
      return (
        typeof value === 'number' &&
        Number.isInteger(value) &&
        value >= definition.min &&
        value <= definition.max &&
        (value - definition.min) % definition.step === 0
      );
  }
}

export function defineCatalog<const S extends readonly SettingDefinition[]>(
  version: number,
  settings: S,
): SettingsCatalog<S> {
  if (!Number.isInteger(version) || version < 1) {
    throw new Error(`settings catalog version must be a positive integer, got ${version}`);
  }
  const seen = new Set<string>();
  for (const definition of settings) {
    const { key } = definition;
    if (seen.has(key)) throw new Error(`duplicate setting key ${key}`);
    seen.add(key);
    if (!isAllowedSettingValue(definition, definition.default)) {
      throw new Error(`default of setting ${key} is not an allowed value`);
    }
  }
  return { version, settings };
}

export function findSetting(catalog: SettingsCatalog, key: string): SettingDefinition | undefined {
  return catalog.settings.find((definition) => definition.key === key);
}

export function defaultSettingValues(catalog: SettingsCatalog): Record<string, SettingValue> {
  return Object.fromEntries(
    catalog.settings.map((definition) => [definition.key, definition.default]),
  );
}

export const SETTINGS_CATALOG = defineCatalog(1, [
  {
    key: 'graphics.quality',
    group: 'graphics',
    kind: 'choice',
    options: ['auto', 'low', 'medium', 'high'],
    default: 'auto',
    storage: 'device',
    apply: 'immediate',
    label: 'settings.graphics.quality.label',
    description: 'settings.graphics.quality.description',
  },
]);

export type AppSettingsCatalog = typeof SETTINGS_CATALOG;
