import { useState } from "react";
import "./style.css";
import { useSimulation } from "./useSimulation.ts";
import { VehicleMap } from "./VehicleMap.tsx";

const NOTICES = {
  starting: "Connecting to the server. If it was asleep, it needs up to one minute to start.",
  lost: "Connection lost. Trying again every 2 seconds. The simulation will start from the beginning.",
};

// The whole page: title on top, map under it.
export function App() {
  const { status, snapshot } = useSimulation();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <>
      <header className="top">
        <h1>Live vehicles around Belval</h1>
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
