export type DistrictTransitionState =
  { phase: 'shop' | 'loading' | 'district'; error: null } | { phase: 'error'; error: string };

export interface PreparedDistrict {
  enter(): void;
  discard(): void;
}

export interface DistrictTransitionOptions {
  load(signal: AbortSignal): Promise<PreparedDistrict>;
  onChange(state: DistrictTransitionState): void;
}

export interface DistrictTransition {
  start(): Promise<void>;
  cancel(): void;
  dispose(): void;
  state(): DistrictTransitionState;
}

export function createDistrictTransition(options: DistrictTransitionOptions): DistrictTransition {
  let current: DistrictTransitionState = { phase: 'shop', error: null };
  let controller: AbortController | null = null;
  let generation = 0;
  let disposed = false;

  const update = (next: DistrictTransitionState) => {
    current = next;
    if (!disposed) options.onChange(next);
  };

  const cancel = () => {
    if (current.phase !== 'loading') return;
    generation += 1;
    controller?.abort();
    controller = null;
    update({ phase: 'shop', error: null });
  };

  return {
    async start() {
      if (disposed || current.phase === 'loading' || current.phase === 'district') return;
      const turn = ++generation;
      controller = new AbortController();
      update({ phase: 'loading', error: null });
      try {
        const prepared = await options.load(controller.signal);
        if (disposed || turn !== generation) {
          prepared.discard();
          return;
        }
        try {
          prepared.enter();
          update({ phase: 'district', error: null });
        } catch (reason) {
          prepared.discard();
          throw reason;
        }
      } catch (reason) {
        if (!disposed && turn === generation) {
          update({
            phase: 'error',
            error: reason instanceof Error ? reason.message : String(reason),
          });
        }
      } finally {
        if (turn === generation) controller = null;
      }
    },
    cancel,
    dispose() {
      cancel();
      disposed = true;
    },
    state: () => current,
  };
}
