import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Snapshot } from "../shared/messages.ts";
import { clock } from "./clock.ts";
import { HISTORY_S } from "./history.ts";

type Props = { history: Snapshot[]; vehicleId: string };

// The speed of one car over the last two simulated minutes.
export function SpeedChart({ history, vehicleId }: Props) {
  const points = history.map(({ timeS, vehicles }) => ({
    timeS,
    speedKmh: vehicles.find((vehicle) => vehicle.id === vehicleId)?.speedKmh,
  }));

  // The time axis is always two minutes wide, with a label every 30 seconds.
  const end = Math.max(HISTORY_S, points.at(-1)?.timeS ?? 0);
  const start = end - HISTORY_S;
  const ticks = [0, 30, 60, 90, 120].map((s) => Math.ceil(start / 30) * 30 + s).filter((s) => s <= end);

  return (
    <ResponsiveContainer width="100%" height={180}>
      <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="timeS" type="number" domain={[start, end]} ticks={ticks} tickFormatter={clock} fontSize={12} />
        <YAxis domain={[0, 60]} allowDataOverflow ticks={[0, 20, 40, 60]} width={28} fontSize={12} />
        <Tooltip labelFormatter={(timeS) => clock(Number(timeS))} formatter={(speed) => [`${speed} km/h`, "Speed"]} />
        <Line dataKey="speedKmh" stroke="var(--moving)" strokeWidth={2} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
