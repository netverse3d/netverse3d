'use client';

import { Alert, Button, Text } from '@netverse/ui/react';
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { loadLocale, localeCatalog, type LocaleId } from './locale-catalog.ts';
import { createLocaleFormatters } from './locale-messages.ts';
import type { Messages } from './message-types.ts';

type LocaleContext = ReturnType<typeof createLocaleFormatters> & { messages: Messages };

const UiLocale = createContext<LocaleContext | null>(null);

export function useUiLocale(): LocaleContext {
  const value = useContext(UiLocale);
  if (!value) throw new Error('LocaleProvider is required');
  return value;
}

export function LocaleProvider({ locale, children }: { locale: LocaleId; children: ReactNode }) {
  const [active, setActive] = useState<{ locale: LocaleId; messages: Messages } | null>(null);
  const [failure, setFailure] = useState<LocaleId | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    void loadLocale(locale).then(
      (messages) => {
        if (current) setActive({ locale, messages });
      },
      () => {
        if (current) setFailure(locale);
      },
    );
    return () => {
      current = false;
    };
  }, [locale, attempt]);

  useLayoutEffect(() => {
    document.documentElement.lang = active?.locale ?? locale;
  }, [active, locale]);

  const value = useMemo(() => {
    if (!active) return null;
    const { intl } = localeCatalog[active.locale];
    return { messages: active.messages, ...createLocaleFormatters(intl) };
  }, [active]);

  if (value) return <UiLocale.Provider value={value}>{children}</UiLocale.Provider>;

  const { loading, error, retry } = localeCatalog[locale];
  return failure === locale ? (
    <main>
      <Alert tone="error">{error}</Alert>
      <Button
        onClick={() => {
          setFailure(null);
          setAttempt((previous) => previous + 1);
        }}
      >
        {retry}
      </Button>
    </main>
  ) : (
    <main>
      <Text role="status">{loading}</Text>
    </main>
  );
}
