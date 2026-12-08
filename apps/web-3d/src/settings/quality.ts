import type { ListenerMiddlewareInstance } from '@reduxjs/toolkit';
import { qualityRequested, type QualityLevel } from '../state/shop-slice.ts';
import { appSettings } from './app-settings.ts';
import type { AppSettingsCatalog, SettingValueOf } from './catalog.ts';
import type { SettingsRootState } from './settings-slice.ts';

export const QUALITY_SETTING = 'graphics.quality';

export type QualityChoice = SettingValueOf<AppSettingsCatalog, typeof QUALITY_SETTING>;

export function selectQualityChoice(state: SettingsRootState): QualityChoice {
  return appSettings.selectSettingValue(state, QUALITY_SETTING);
}

export function resolveQuality(choice: QualityChoice, detect: () => QualityLevel): QualityLevel {
  return choice === 'auto' ? detect() : choice;
}

export function connectQualitySetting(
  listener: ListenerMiddlewareInstance,
  detect: () => QualityLevel,
) {
  return listener.startListening({
    predicate: (_action, current, previous) =>
      selectQualityChoice(current as SettingsRootState) !==
      selectQualityChoice(previous as SettingsRootState),
    effect: (_action, api) => {
      const choice = selectQualityChoice(api.getState() as SettingsRootState);
      api.dispatch(qualityRequested(resolveQuality(choice, detect)));
    },
  });
}
