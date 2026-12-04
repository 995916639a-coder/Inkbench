export const strokeColors = {
  green: { label: "松绿", value: "#507b63" },
  ink: { label: "墨黑", value: "#2f3530" },
  blue: { label: "深蓝", value: "#315b99" },
  teal: { label: "青绿", value: "#177c79" },
  red: { label: "砖红", value: "#b74442" },
  amber: { label: "琥珀", value: "#a5620d" },
  purple: { label: "紫色", value: "#784e96" },
} as const;

export type StrokeColor = keyof typeof strokeColors;
export const defaultStrokeColor: StrokeColor = "green";

export function isStrokeColor(value: unknown): value is StrokeColor {
  return typeof value === "string" && Object.hasOwn(strokeColors, value);
}
