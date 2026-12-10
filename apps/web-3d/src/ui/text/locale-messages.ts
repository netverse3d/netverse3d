type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };
export type PluralMessage = Readonly<{ plural: string; forms: Readonly<PluralForms> }>;
export type LocaleMessage = string | PluralMessage;

export function pluralMessage(plural: string, forms: PluralForms): PluralMessage {
  return { plural, forms };
}

const PARAMETER = /\{([A-Za-z][A-Za-z0-9]*)\}/g;

export function createLocaleFormatters(locale: string) {
  const number = new Intl.NumberFormat(locale);
  const plurals = new Intl.PluralRules(locale);
  function format(
    message: LocaleMessage,
    values: Readonly<Record<string, string | number>>,
  ): string {
    let pattern = message;
    if (typeof pattern !== 'string') {
      const count = values[pattern.plural];
      if (typeof count !== 'number')
        throw new Error(`Missing numeric message parameter: ${pattern.plural}`);
      pattern = pattern.forms[plurals.select(count)] ?? pattern.forms.other;
    }
    return pattern.replace(PARAMETER, (token: string, name: string) => {
      const value = Object.hasOwn(values, name) ? values[name] : undefined;
      if (value === undefined) return token;
      return typeof value === 'number' ? number.format(value) : value;
    });
  }
  return {
    format,
    number,
    decimal: new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    dateTime: new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }),
    clock: new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }),
    monthYear: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }),
  };
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parameters(pattern: string, selector?: string) {
  return [...new Set([...pattern.matchAll(PARAMETER)].map((match) => match[1]))]
    .filter((name) => name !== selector)
    .sort()
    .join(',');
}

function plural(value: unknown): value is PluralMessage {
  return record(value) && typeof value.plural === 'string' && record(value.forms);
}

export function validateLocaleMessages(
  locale: string,
  reference: unknown,
  candidate: unknown,
  intl = locale,
): string[] {
  const issues: string[] = [];
  const categories: ReadonlySet<string> = new Set(
    new Intl.PluralRules(intl).resolvedOptions().pluralCategories,
  );
  function comparePattern(expected: string, actual: string, key: string, selector?: string) {
    if (expected.trim() && !actual.trim()) issues.push(`${locale} ${key}: empty message`);
    if (parameters(expected, selector) !== parameters(actual, selector)) {
      issues.push(`${locale} ${key}: message parameters differ`);
    }
  }

  function compareMessageNode(expected: unknown, actual: unknown, key: string) {
    const fail = (reason: string) => issues.push(`${locale} ${key}: ${reason}`);
    if (typeof expected === 'string') {
      if (typeof actual !== 'string') fail('missing or invalid text');
      else comparePattern(expected, actual, key);
      return;
    }
    if (plural(expected)) {
      if (!plural(actual) || actual.plural !== expected.plural) {
        fail('missing plural or invalid selector');
        return;
      }
      if (typeof actual.forms.other !== 'string') fail('missing plural branch other');
      for (const [category, pattern] of Object.entries(actual.forms)) {
        if (!categories.has(category) || typeof pattern !== 'string') {
          fail(`invalid plural branch ${category}`);
          continue;
        }
        const referenceBranch =
          expected.forms[category as Intl.LDMLPluralRule] ?? expected.forms.other;
        if (typeof referenceBranch === 'string') {
          comparePattern(referenceBranch, pattern, `${key}.${category}`, expected.plural);
        }
      }
      return;
    }
    if (!record(expected) || !record(actual)) {
      fail('missing or invalid message group');
      return;
    }
    for (const name of Object.keys(actual)) {
      if (!Object.hasOwn(expected, name))
        issues.push(`${locale} ${[key, name].filter(Boolean).join('.')}: unknown key`);
    }
    for (const [name, value] of Object.entries(expected)) {
      compareMessageNode(
        value,
        Object.hasOwn(actual, name) ? actual[name] : undefined,
        [key, name].filter(Boolean).join('.'),
      );
    }
  }
  compareMessageNode(reference, candidate, '');
  return issues;
}
