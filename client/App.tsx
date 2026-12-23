import { useState } from "react";
import { Controls } from "./Controls.tsx";
import "./style.css";
import { useSimulation } from "./useSimulation.ts";
import { VehicleMap } from "./VehicleMap.tsx";

const NOTICES = {
  starting: "Connecting to the server. If it was asleep, it needs up to one minute to start.",
  lost: "Connection lost. Trying again every 2 seconds. The simulation will start from the beginning.",
};

// The whole page: title and buttons on top, map under them.
export function App() {
  const { status, snapshot, send } = useSimulation();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <>
      <header className="top">
        <h1>Live vehicles around Belval</h1>
        <Controls snapshot={snapshot} connected={status === "connected"} send={send} />
      </header>
      <main>
        {status !== "connected" && (
          <p className="notice" role="status">
            {NOTICES[status]}
          </p>
        )}
        <VehicleMap vehicles={snapshot.vehicles} selectedId={selectedId} onSelect={setSelectedId} />
      </main>
    </>
  );
}
