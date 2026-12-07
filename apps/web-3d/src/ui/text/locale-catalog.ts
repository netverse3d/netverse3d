import { createLocaleLoader } from './locale-loading.ts';
import type { Messages } from './message-types.ts';

export const DEFAULT_LOCALE = 'vi';
export const PREVIEW_LOCALE = 'qps-ploc';

export const localeCatalog = {
  vi: {
    label: 'Tiếng Việt',
    load: () => import('./vi.ts').then(({ vi }) => vi),
    intl: 'vi-VN',
    loading: 'Đang tải ngôn ngữ…',
    error: 'Chưa tải được ngôn ngữ.',
    retry: 'Thử lại',
  },
  en: {
    label: 'English',
    load: () => import('./en.ts').then(({ en }) => en),
    intl: 'en-US',
    loading: 'Loading language…',
    error: 'Could not load the language.',
    retry: 'Try again',
  },
  [PREVIEW_LOCALE]: {
    label: 'Pseudo',
    load: () => import('./pseudo.ts').then(({ pseudo }) => pseudo),
    intl: 'vi-VN',
    loading: 'Đang tải ngôn ngữ…',
    error: 'Chưa tải được ngôn ngữ.',
    retry: 'Thử lại',
  },
} as const;

export type LocaleId = keyof typeof localeCatalog;

export const loadLocale = createLocaleLoader<LocaleId, Messages>(localeCatalog);
