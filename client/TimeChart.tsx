import { Bar, BarChart, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { clock } from "./clock.ts";

type Props = { movingS: number; stoppedS: number };

// How the car has spent its time since it was added. The full width of the chart is the total time,
// so the length of each bar is its share.
export function TimeChart({ movingS, stoppedS }: Props) {
  const total = (movingS + stoppedS) || 1; // never zero, because we divide by it
  const label = (seconds: number) => `${clock(seconds)} (${Math.round((100 * seconds) / total)}%)`;
  const bars = [
    { name: "Moving", seconds: movingS, label: label(movingS), fill: "var(--moving)" },
    { name: "Stopped", seconds: stoppedS, label: label(stoppedS), fill: "var(--stopped)" },
  ];

  return (
    <ResponsiveContainer width="100%" height={72}>
      <BarChart data={bars} layout="vertical" margin={{ top: 0, right: 88, bottom: 0, left: 0 }}>
        <XAxis type="number" domain={[0, total]} hide />
        <YAxis type="category" dataKey="name" width={56} fontSize={12} axisLine={false} tickLine={false} />
        <Bar dataKey="seconds" barSize={20} minPointSize={1} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          <LabelList dataKey="label" position="right" fill="var(--text)" fontSize={12} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
