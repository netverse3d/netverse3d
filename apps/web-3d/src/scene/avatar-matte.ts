export function matteFromBackdrops(
  dark: Uint8ClampedArray,
  light: Uint8ClampedArray,
): Uint8ClampedArray<ArrayBuffer> {
  if (dark.length !== light.length || dark.length % 4 !== 0) {
    throw new RangeError('backdrop captures must have the same size');
  }
  const out = new Uint8ClampedArray(dark.length);
  for (let index = 0; index < dark.length; index += 4) {
    const spread =
      (light[index]! -
        dark[index]! +
        light[index + 1]! -
        dark[index + 1]! +
        light[index + 2]! -
        dark[index + 2]!) /
      3;
    const alpha = Math.min(255, Math.max(0, 255 - spread));
    if (alpha < 1) continue;
    const gain = 255 / alpha;
    out[index] = dark[index]! * gain;
    out[index + 1] = dark[index + 1]! * gain;
    out[index + 2] = dark[index + 2]! * gain;
    out[index + 3] = alpha;
  }
  return out;
}
