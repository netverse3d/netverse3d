import { DEFAULT_LOCALE, loadLocale, localeCatalog } from '../src/ui/text/locale-catalog.ts';
import { validateLocaleMessages } from '../src/ui/text/locale-messages.ts';

const reference = await loadLocale(DEFAULT_LOCALE);
const checks = await Promise.all(
  Object.keys(localeCatalog).map(async (locale) =>
    validateLocaleMessages(locale, reference, await loadLocale(locale), localeCatalog[locale].intl),
  ),
);
const errors = checks.flat();
if (errors.length > 0) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
}
