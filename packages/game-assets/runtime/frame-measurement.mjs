export function createFrameMeasurement(duration = 30000) {
  let start = null;
  let previous = null;
  const samples = [];
  return {
    reset() {
      start = null;
      previous = null;
      samples.length = 0;
    },
    sample(now) {
      if (start === null) start = now;
      if (previous !== null) samples.push(now - previous);
      previous = now;
      const elapsed = now - start;
      if (elapsed < duration || !samples.length) return null;
      const sorted = [...samples].sort((a, b) => a - b);
      const result = {
        duration: elapsed,
        frames: samples.length,
        fps: (samples.length * 1000) / elapsed,
        median: sorted[Math.floor(sorted.length / 2)],
        p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
      };
      this.reset();
      return result;
    },
  };
}
