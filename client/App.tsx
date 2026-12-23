import { lazy, Suspense, useState } from "react";
import { Controls } from "./Controls.tsx";
import "./style.css";
import { useSimulation } from "./useSimulation.ts";
import { VehicleMap } from "./VehicleMap.tsx";

// The charts need Recharts, which is bigger than the rest of the page. The browser downloads it
// at the first click on a car, so the map opens faster.
const VehiclePanel = lazy(() => import("./VehiclePanel.tsx").catch(() => ({ default: PanelError })));

// Shown instead of the details when this download fails. Without it, the whole page would turn white.
function PanelError() {
  return <p className="hint">The charts could not be loaded. Please reload the page.</p>;
}

const NOTICES = {
  starting: "Connecting to the server. If it was asleep, it needs up to one minute to start.",
  lost: "Connection lost. Trying again every 2 seconds. The simulation will start from the beginning.",
};

// The whole page: title and buttons on top, map on the left, details of one car on the right.
export function App() {
  const { status, snapshot, history, send } = useSimulation();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = snapshot.vehicles.find((vehicle) => vehicle.id === selectedId);
  if (selectedId && !selected) setSelectedId(null); // the car is gone after a reset: close its panel for good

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
        <aside className="panel">
          {selected ? (
            <Suspense fallback={<p className="hint">Loading the charts</p>}>
              <VehiclePanel vehicle={selected} history={history} onClose={() => setSelectedId(null)} />
            </Suspense>
          ) : (
            <p className="hint">
              Click a car on the map to see its details. Blue cars are moving. Orange cars are stopped at a red light or
              behind another car.
            </p>
          )}
        </aside>
      </main>
    </>
  );
}
