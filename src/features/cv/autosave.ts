type Status = { kind: 'saved' | 'saving' } | { kind: 'error'; message: string };

// A single writer per open editor; the latest staged snapshot always wins within it.
export function createAutosave<T>(write: (value: T) => Promise<void>, delay = 450) {
  let pending: { value: T } | undefined;
  let active: Promise<boolean> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let status: Status = { kind: 'saved' };
  const listeners = new Set<() => void>();
  const publish = (next: Status) => {
    status = next;
    listeners.forEach(listener => listener());
  };

  function flush(): Promise<boolean> {
    clearTimeout(timer);
    if (active) return active;
    if (!pending) return Promise.resolve(true);
    publish({ kind: 'saving' });
    active = Promise.resolve().then(async () => {
      while (pending) {
        clearTimeout(timer);
        const attempt = pending;
        try {
          await write(attempt.value);
        } catch (cause) {
          // If the user corrected the failed snapshot while it was writing, try the correction.
          if (pending !== attempt) continue;
          publish({ kind: 'error', message: cause instanceof Error ? cause.message : 'Periksa penyimpanan browser, lalu coba lagi.' });
          return false;
        }
        if (pending === attempt) pending = undefined;
      }
      publish({ kind: 'saved' });
      return true;
    }).finally(() => { active = undefined; });
    return active;
  }

  return {
    stage(value: T) {
      pending = { value };
      publish({ kind: 'saving' });
      clearTimeout(timer);
      timer = setTimeout(() => { void flush(); }, delay);
    },
    flush,
    discard() {
      if (active) return false;
      clearTimeout(timer);
      pending = undefined;
      publish({ kind: 'saved' });
      return true;
    },
    hasPending: () => pending !== undefined,
    getStatus: () => status,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
