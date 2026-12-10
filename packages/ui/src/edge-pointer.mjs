const PRECISION = 1e6;

function tidy(value) {
  return Math.round(value * PRECISION) / PRECISION + 0;
}

export function edgePosition(bearing) {
  const radians = (bearing * Math.PI) / 180;
  const dx = Math.sin(radians);
  const dy = -Math.cos(radians);
  const reach = 1 / Math.max(Math.abs(dx), Math.abs(dy));
  return { x: tidy((dx * reach + 1) * 50), y: tidy((dy * reach + 1) * 50) };
}
