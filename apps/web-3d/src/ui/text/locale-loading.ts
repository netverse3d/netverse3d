export function createLocaleLoader<Id extends string, Messages>(
  locales: Readonly<Record<Id, { load: () => Promise<Messages> }>>,
) {
  const pending = new Map<Id, Promise<Messages>>();
  return (id: Id): Promise<Messages> => {
    const cached = pending.get(id);
    if (cached) return cached;
    const load = locales[id].load().catch((error: unknown) => {
      pending.delete(id);
      throw error;
    });
    pending.set(id, load);
    return load;
  };
}
