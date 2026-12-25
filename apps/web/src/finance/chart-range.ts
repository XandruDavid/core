// The top of a chart's axis: the smallest round amount that fits a value, at least €1,000. In
// cents.
export function roundTop(value: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(value, 100_000)));
  const step = [1, 1.5, 2, 3, 4, 5, 6, 8, 10].find(
    (step) => step * magnitude >= value,
  );
  return (step ?? 10) * magnitude;
}
