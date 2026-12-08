export type LocaleTransfer<Id> = { locale: Id; phase: 'loading' | 'error' };

export type ReadyLocale<Id, Pack> = {
  locale: Id;
  phase: 'ready';
  messages: Pack;
  apply?: (locale: Id) => void;
};

export type LocaleResult<Id, Pack> = LocaleTransfer<Id> | ReadyLocale<Id, Pack>;

export function createLocaleSelection<Id extends string, Pack>(
  load: (locale: Id) => Promise<Pack>,
) {
  let latest = 0;

  return {
    async request(
      locale: Id,
      report: (status: LocaleResult<Id, Pack>) => void,
      apply?: (locale: Id) => void,
    ) {
      const request = ++latest;
      report({ locale, phase: 'loading' });
      let messages: Pack;
      try {
        messages = await load(locale);
      } catch {
        if (request === latest) report({ locale, phase: 'error' });
        return;
      }
      if (request !== latest) return;
      report({ locale, phase: 'ready', messages, apply });
    },
    cancel() {
      latest += 1;
    },
  };
}
