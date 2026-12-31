export const counts = [1, 2, 4, 8];
export const samples = [0, 1, 2, 3, 4];
export const defaultX = 3;

export const plotX = (x: number) => 32 + 65 * x;
export const plotY = (y: number) => 200 - 11 * y;

export function contributions(count: number, x: number) {
  const step = 4 / count;
  return Array.from(
    { length: count },
    (_, index) =>
      (index === 0 ? step : 2 * step) * Math.max(0, x - index * step),
  );
}

export const total = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0);
export const format = (value: number) => String(Math.round(value * 100) / 100);
