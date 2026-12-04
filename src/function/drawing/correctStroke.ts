import type { Point } from "../viewport";
import { finishStroke } from "./drawing";
import type { StrokePath } from "./drawing";

export function correctStroke(points: readonly Point[], scale: number, lockAngle = false): StrokePath | null {
  const path = finishStroke(points);
  if (!path || path.length === 1) return path;

  const start = path[0];
  const end = path[path.length - 1];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (lockAngle && length > 0) return [start, snapEnd(start, dx, dy, Math.PI / 4)];

  const pixels = length * scale;
  if (pixels >= 32 && followsLine(path, dx / length, dy / length, Math.min(9, Math.max(3, pixels * .05)) / scale)) {
    const axis = snapEnd(start, dx, dy, Math.PI / 2);
    const nearAxis = Math.hypot(axis.x - end.x, axis.y - end.y) <= length * Math.sin(Math.PI / 24);
    return [start, nearAxis ? axis : end];
  }

  // Keep corners sharp and limit each correction to a small on-screen distance.
  const limit = 1.5 / scale;
  return [start, ...path.slice(1, -1).map((point, index) => {
    const previous = path[index];
    const next = path[index + 2];
    const inX = point.x - previous.x;
    const inY = point.y - previous.y;
    const outX = next.x - point.x;
    const outY = next.y - point.y;
    if (inX * outX + inY * outY <= .25 * Math.hypot(inX, inY) * Math.hypot(outX, outY)) return point;
    const offsetX = (outX - inX) / 4;
    const offsetY = (outY - inY) / 4;
    const fraction = Math.min(1, limit / Math.hypot(offsetX, offsetY));
    return { x: point.x + offsetX * fraction, y: point.y + offsetY * fraction };
  }), end];
}

function followsLine(path: StrokePath, x: number, y: number, tolerance: number): boolean {
  let furthest = 0;
  return path.every((point) => {
    const dx = point.x - path[0].x;
    const dy = point.y - path[0].y;
    const progress = dx * x + dy * y;
    if (Math.abs(dx * y - dy * x) > tolerance || progress < furthest - tolerance) return false;
    furthest = Math.max(furthest, progress);
    return true;
  });
}

function snapEnd(start: Point, dx: number, dy: number, step: number): Point {
  const angle = Math.round(Math.atan2(dy, dx) / step) * step;
  const x = Math.abs(Math.cos(angle)) < 1e-9 ? 0 : Math.cos(angle);
  const y = Math.abs(Math.sin(angle)) < 1e-9 ? 0 : Math.sin(angle);
  const length = dx * x + dy * y;
  return { x: start.x + length * x, y: start.y + length * y };
}
