'use client';

import { Alert, Button, Text } from '@netverse/ui/react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { INTERFACE_LANGUAGE, SETTINGS_CATALOG } from '../../settings/catalog.ts';
import { browserSettingsStorage, readDeviceSettings } from '../../settings/storage.ts';
import {
  isInterfaceLocale,
  loadLocale,
  localeCatalog,
  PREVIEW_LOCALE,
  type LocaleId,
} from './locale-catalog.ts';
import { createLocaleFormatters } from './locale-messages.ts';
import {
  createLocaleSelection,
  type LocaleTransfer,
  type ReadyLocale,
} from './locale-selection.ts';
import type { Messages } from './message-types.ts';

type LocaleRequest = { locale: LocaleId; apply?: () => void };
type LocaleContext = ReturnType<typeof createLocaleFormatters> & {
  messages: Messages;
  transfer: LocaleTransfer<LocaleId> | null;
  changeLocale: (locale: LocaleId, apply?: () => void) => void;
  retryLocale: () => void;
};

const UiLocale = createContext<LocaleContext | null>(null);

export function useUiLocale(): LocaleContext {
  const value = useContext(UiLocale);
  if (!value) throw new Error('LocaleProvider is required');
  return value;
}

export function LocaleProvider({ locale, children }: { locale: LocaleId; children: ReactNode }) {
  const [active, setActive] = useState<ReadyLocale<LocaleId, Messages> | null>(null);
  const committed = useRef<ReadyLocale<LocaleId, Messages> | null>(null);
  const [transfer, setTransfer] = useState<LocaleTransfer<LocaleId> | null>(null);
  const [selection] = useState(() => createLocaleSelection(loadLocale));
  const requested = useRef<LocaleRequest>({ locale });

  const changeLocale = useCallback(
    (next: LocaleId, apply?: () => void) => {
      requested.current = { locale: next, apply };
      void selection.request(
        next,
        (status) => {
          if (status.phase === 'ready') {
            setActive(status);
            setTransfer(null);
          } else {
            setTransfer(status);
          }
        },
        apply,
      );
    },
    [selection],
  );

  const retryLocale = useCallback(() => {
    const { locale: next, apply } = requested.current;
    changeLocale(next, apply);
  }, [changeLocale]);

  useEffect(() => {
    const stored = readDeviceSettings(SETTINGS_CATALOG, browserSettingsStorage())[
      INTERFACE_LANGUAGE
    ];
    changeLocale(locale !== PREVIEW_LOCALE && isInterfaceLocale(stored) ? stored : locale);
    return selection.cancel;
  }, [changeLocale, locale, selection]);

  useLayoutEffect(() => {
    document.documentElement.lang = active?.locale ?? locale;
    if (!active || active === committed.current) return;
    committed.current = active;
    active.apply?.(active.locale);
  }, [active, locale]);

  const activeLocale = active?.locale ?? locale;
  const formatters = useMemo(
    () => createLocaleFormatters(localeCatalog[activeLocale].intl),
    [activeLocale],
  );
  const value = active
    ? { messages: active.messages, ...formatters, transfer, changeLocale, retryLocale }
    : null;

  if (value) return <UiLocale.Provider value={value}>{children}</UiLocale.Provider>;

  const { loading, error, retry } = localeCatalog[transfer?.locale ?? locale];
  return transfer?.phase === 'error' ? (
    <main>
      <Alert tone="error">{error}</Alert>
      <Button onClick={retryLocale}>{retry}</Button>
    </main>
  ) : (
    <main>
      <Text role="status">{loading}</Text>
    </main>
  );
}
