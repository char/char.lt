export function pulseAt(x: number, k: number) {
  // x is in hundredths and k in tenths. Keep the cancellations exact.
  const left = Math.round((x - 1) * k * 1000);
  const right = Math.round((x - 3) * k * 1000);
  const values = [left + 1000, left, right, right - 1000].map((n) =>
    Math.max(0, n),
  );
  const [a, b, c, d] = values;
  return {
    activations: values.map((n) => n / 1000),
    sum: (a - b - c + d) / 1000,
  };
}
