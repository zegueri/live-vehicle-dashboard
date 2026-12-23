import { MAX_VEHICLES, TIME_SCALES, type Command, type Snapshot } from "../shared/messages.ts";
import { clock } from "./clock.ts";

type Props = { snapshot: Snapshot; connected: boolean; send: (command: Command) => void };

// The buttons of the simulation. They show the state sent by the server, not a copy kept in the
// page: after a click on 5x, "5x" is selected when the server answers, about 0.1 second later.
export function Controls({ snapshot, connected, send }: Props) {
  const { running, timeScale, timeS, vehicles } = snapshot;

  return (
    <fieldset className="controls" disabled={!connected}>
      <button onClick={() => send({ type: "start" })} disabled={running}>
        Start
      </button>
      <button onClick={() => send({ type: "pause" })} disabled={!running}>
        Pause
      </button>
      <button onClick={() => send({ type: "reset" })}>Reset</button>
      <button onClick={() => send({ type: "add" })} disabled={vehicles.length === MAX_VEHICLES}>
        Add vehicle
      </button>

      <fieldset className="speeds">
        <legend>Simulation speed</legend>
        {TIME_SCALES.map((value) => (
          <label key={value}>
            <input
              type="radio"
              name="speed"
              checked={timeScale === value}
              onChange={() => send({ type: "timeScale", value })}
            />
            {value}x
          </label>
        ))}
      </fieldset>

      <span>
        {vehicles.length} vehicles ({MAX_VEHICLES} max)
      </span>
      <span>Simulated time {clock(timeS)}</span>
    </fieldset>
  );
}
