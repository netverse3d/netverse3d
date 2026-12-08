import { createSlice, type ListenerMiddlewareInstance, type PayloadAction } from '@reduxjs/toolkit';
import {
  defaultSettingValues,
  findSetting,
  isAllowedSettingValue,
  type SettingKey,
  type SettingValue,
  type SettingValueOf,
  type SettingValues,
  type SettingsCatalog,
} from './catalog.ts';
import { writeDeviceSetting, type SettingsStorageArea } from './storage.ts';

export interface SettingsState {
  values: Record<string, SettingValue>;
}

export interface SettingChange {
  key: string;
  value: SettingValue;
}

export interface SettingsRootState {
  settings: SettingsState;
}

function applyAllowed(
  catalog: SettingsCatalog,
  state: SettingsState,
  key: string,
  value: SettingValue,
) {
  const definition = findSetting(catalog, key);
  if (definition && isAllowedSettingValue(definition, value)) state.values[key] = value;
}

export function createSettingsSlice<C extends SettingsCatalog>(
  catalog: C,
  initialValues: SettingValues = defaultSettingValues(catalog),
) {
  const slice = createSlice({
    name: 'settings',
    reducerPath: 'settings',
    initialState: {
      values: { ...defaultSettingValues(catalog), ...initialValues },
    } as SettingsState,
    reducers: {
      settingChanged(state, action: PayloadAction<SettingChange>) {
        applyAllowed(catalog, state, action.payload.key, action.payload.value);
      },
      settingsRestored(state, action: PayloadAction<SettingValues>) {
        for (const [key, value] of Object.entries(action.payload)) {
          applyAllowed(catalog, state, key, value);
        }
      },
    },
  });

  function changeSetting<K extends SettingKey<C>>(key: K, value: SettingValueOf<C, K>) {
    return slice.actions.settingChanged({ key, value: value as SettingValue });
  }

  function selectSettingValue<K extends SettingKey<C>>(
    state: SettingsRootState,
    key: K,
  ): SettingValueOf<C, K> {
    return state.settings.values[key] as SettingValueOf<C, K>;
  }

  function selectSettingValues(state: SettingsRootState): SettingValues {
    return state.settings.values;
  }

  return { catalog, slice, changeSetting, selectSettingValue, selectSettingValues };
}

export type SettingsModule<C extends SettingsCatalog = SettingsCatalog> = ReturnType<
  typeof createSettingsSlice<C>
>;

export function connectSettingsStorage(
  listener: ListenerMiddlewareInstance,
  settings: Pick<SettingsModule, 'catalog' | 'selectSettingValues'>,
  area: SettingsStorageArea | null,
) {
  return listener.startListening({
    predicate: (_action, current, previous) =>
      settings.selectSettingValues(current as SettingsRootState) !==
      settings.selectSettingValues(previous as SettingsRootState),
    effect: (_action, api) => {
      const before = settings.selectSettingValues(api.getOriginalState() as SettingsRootState);
      const after = settings.selectSettingValues(api.getState() as SettingsRootState);
      for (const [key, value] of Object.entries(after)) {
        if (!Object.is(before[key], value)) writeDeviceSetting(settings.catalog, area, key, value);
      }
    },
  });
}
