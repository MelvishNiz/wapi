// Serializes calls to fn, waiting gapMs + random(0..jitterMs) after each one finishes before the next starts.
// ponytail: in-memory per process, no hourly/daily cap; add a counter in SQLite when bulk sends need quotas.
export const throttle = <A extends unknown[], R>(fn: (...args: A) => Promise<R>, gapMs: number, jitterMs: number) => {
  let tail: Promise<unknown> = Promise.resolve();
  return (...args: A): Promise<R> => {
    const run = tail.then(() => fn(...args));
    // A failed send must not jam the queue
    tail = run.catch(() => {}).then(() => Bun.sleep(gapMs + Math.random() * jitterMs));
    return run;
  };
};
