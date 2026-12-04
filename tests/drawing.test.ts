import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createWorkspaceStore } from "../desktop/workspaceStore";
import { addStroke } from "../src/function/canvas-items";
import { correctStroke } from "../src/function/drawing";
import { createCanvas } from "../src/workspace/workspace";

test("corrected pen straightens and snaps near-axis strokes at different zoom levels", () => {
  for (const scale of [0.5, 1, 2]) {
    const horizontal = [{ x: 0, y: 5 }, { x: 40, y: 3 }, { x: 100, y: 8 }];
    const vertical = [{ x: 5, y: 0 }, { x: 3, y: 40 }, { x: 8, y: 100 }];
    const atScale = (points: typeof horizontal) => points.map(({ x, y }) => ({ x: x / scale, y: y / scale }));
    assert.deepEqual(correctStroke(atScale(horizontal), scale), atScale([horizontal[0], { x: 100, y: 5 }]));
    assert.deepEqual(correctStroke(atScale(vertical), scale), atScale([vertical[0], { x: 5, y: 100 }]));
  }
});

test("corrected pen smooths jitter and keeps corners, closed loops and dots", () => {
  const corner = { x: 16, y: 0 };
  const path = [{ x: 0, y: 0 }, { x: 8, y: 2 }, corner, { x: 16, y: 20 }];
  assert.deepEqual(correctStroke(path, 1), [path[0], { x: 8, y: 1 }, corner, path[3]]);

  const loop = [{ x: 0, y: 0 }, { x: 8, y: -8 }, { x: 16, y: 0 }, { x: 8, y: 8 }, { x: 0, y: 0 }];
  assert.deepEqual(correctStroke(loop, 1), loop);
  assert.deepEqual(correctStroke([corner, corner], 1), [corner]);
});

test("Shift locks corrected strokes to a 45 degree increment", () => {
  const path = correctStroke([{ x: 0, y: 0 }, { x: 5, y: 82 }, { x: 70, y: 52 }], 1, true);
  assert.equal(path?.length, 2);
  assert(Math.abs(path[1].x - path[1].y) < 1e-9);
});

test("colored, legacy and arrow strokes share the same saved workspace", async () => {
  const directory = await mkdtemp(join(tmpdir(), "inkbench-stroke-color-"));
  try {
    const store = createWorkspaceStore(join(directory, "workspace.json"));
    const canvas = createCanvas("canvas");
    const first = { x: 1, y: 2 };
    const last = { x: 3, y: 4 };
    const legacy = addStroke([], "legacy-stroke", [first]);
    const colored = addStroke(legacy, "colored-stroke", [first, last], { color: "red" });
    canvas.items = addStroke(colored, "arrow", [first, last], { style: "arrow", bend: "left" });
    const workspace = { version: 1 as const, notes: [], canvases: [canvas], activeEntry: null };
    await store.saveWorkspace(workspace);
    assert.deepEqual(await store.loadWorkspace(), workspace);
    assert.equal(Object.hasOwn(canvas.items[0], "color"), false);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
