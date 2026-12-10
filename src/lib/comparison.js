export function compareBoxes(before, after) {
  const baseline = new Map(before.map((box) => [box.id, box]));
  let kept = 0;
  let fixed = 0;
  let added = 0;
  for (const result of after) {
    const previous = baseline.get(result.id);
    if (!previous) added++;
    else if (previous.box.some((coord, index) => coord !== result.box[index])) fixed++;
    else kept++;
  }
  return { removed: before.length - kept - fixed, kept, fixed, added };
}

export function reviewSplit(elapsedMs) {
  const progress = Math.min(1, Math.max(0, elapsedMs / 1200));
  return Math.ceil(100 * (1 - progress) ** 2);
}
