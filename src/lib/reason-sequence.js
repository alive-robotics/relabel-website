export function reasonFrame(progress, count) {
  const position = Math.max(0, Math.min(1, progress)) * count;
  const index = Math.min(count - 1, Math.floor(position));
  const phase = position - index;
  const edge = 0.16;
  const enter = index === 0 ? 1 : phase / edge;
  const exit = index === count - 1 ? 1 : (1 - phase) / edge;
  const opacity = Math.min(1, enter, exit);
  return { index, opacity, offset: (enter < exit ? 1 : -1) * (1 - opacity) * 24 };
}
