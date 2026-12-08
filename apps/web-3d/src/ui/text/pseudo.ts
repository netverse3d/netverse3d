import type { Messages } from './message-types.ts';
import { vi } from './vi.ts';

function expand(value: unknown): unknown {
  if (typeof value === 'string') {
    if (value.length <= 1) return value;
    return `⟦${value.replace(/\{[A-Za-z][A-Za-z0-9]*\}|[aeiouăâêôơư]/giu, (part) =>
      part.startsWith('{') ? part : part.repeat(2),
    )}⟧`;
  }
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, key === 'plural' ? entry : expand(entry)]),
  );
}

export const pseudo = expand(vi) as Messages;
