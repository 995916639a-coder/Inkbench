export const strokeWidths = [1, 1.8, 2.8, 4.5, 7] as const;
export type StrokeWidth = (typeof strokeWidths)[number];
export const defaultStrokeWidth = strokeWidths[2];

export function isStrokeWidth(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}
