import type { PluralMessage } from './locale-messages.ts';
import type { vi } from './vi.ts';

type Localized<T> = T extends PluralMessage
  ? PluralMessage
  : T extends string
    ? string
    : { [Key in keyof T]: Localized<T[Key]> };

export type Messages = Localized<typeof vi>;
