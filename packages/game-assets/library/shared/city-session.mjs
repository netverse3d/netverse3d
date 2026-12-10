export function createCitySession({ load, onState }) {
  let generation = 0;
  let active = null;
  let controller = null;
  let disposed = false;

  function release() {
    const previous = active;
    active = null;
    previous?.handle.dispose();
  }

  function close() {
    generation += 1;
    controller?.abort();
    controller = null;
    release();
    onState({ status: 'idle' });
  }

  return {
    async open(id) {
      if (disposed) throw new Error('City session is disposed');
      const ticket = ++generation;
      controller?.abort();
      release();
      const request = new AbortController();
      controller = request;
      onState({ status: 'loading', id });
      let result = null;
      try {
        result = await load(id, request.signal);
        if (ticket !== generation || disposed) {
          result.handle.dispose();
          return { status: 'superseded' };
        }
        active = result;
        onState({ status: 'ready', id, ...result });
        return { status: 'ready' };
      } catch (error) {
        if (active === result) active = null;
        result?.handle.dispose();
        if (ticket !== generation || disposed) return { status: 'superseded' };
        onState({ status: 'error', id, error });
        return { status: 'error', error };
      }
    },
    close,
    dispose() {
      if (disposed) return;
      disposed = true;
      close();
    },
  };
}
