import assert from "node:assert/strict";
import { test } from "node:test";
import type { Snapshot } from "../shared/messages.ts";
import { addToHistory } from "./history.ts";

const at = (timeS: number): Snapshot => ({ timeS, running: true, timeScale: 1, vehicles: [] });

test("keeps one snapshot per simulated second, for two minutes", () => {
  let history: Snapshot[] = [];
  for (let i = 0; i <= 3000; i++) history = addToHistory(history, at(i / 10));
  assert.deepEqual([history[0].timeS, history.at(-1)!.timeS, history.length], [180, 300, 121]);
});

test("starts again when the time goes back to zero", () => {
  const history = addToHistory([at(8), at(9)], at(0));
  assert.deepEqual(history, [at(0)]);
});
