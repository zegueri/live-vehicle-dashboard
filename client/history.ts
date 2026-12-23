import type { Snapshot } from "../shared/messages.ts";

export const HISTORY_S = 120; // the speed chart shows the last two simulated minutes

// Adds the latest snapshot to the history, at most one per simulated second. When the time goes
// back to zero (reset, or a new connection), the history starts again.
export function addToHistory(history: Snapshot[], latest: Snapshot) {
  const previous = history.at(-1);
  if (!previous || latest.timeS < previous.timeS) return [latest];
  if (Math.floor(latest.timeS) === Math.floor(previous.timeS)) return history;
  return [...history, latest].slice(-HISTORY_S - 1);
}
