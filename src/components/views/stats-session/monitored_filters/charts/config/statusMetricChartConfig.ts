export const makeStatusValueFormatter =
  (unit?: string) =>
  (value: number): string => {
    const formatted = Number.isInteger(value)
      ? String(value)
      : value.toFixed(2);
    return unit ? `${formatted} ${unit}` : formatted;
  };
