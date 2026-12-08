import { SETTINGS_CATALOG } from './catalog.ts';
import { createSettingsSlice } from './settings-slice.ts';

export const appSettings = createSettingsSlice(SETTINGS_CATALOG);
