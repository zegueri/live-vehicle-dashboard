import type { Snapshot, Vehicle } from "../shared/messages.ts";
import { SpeedChart } from "./SpeedChart.tsx";
import { TimeChart } from "./TimeChart.tsx";

type Props = { vehicle: Vehicle; history: Snapshot[]; onClose: () => void };

// The details of the selected car: numbers first, then the two live charts.
export default function VehiclePanel({ vehicle, history, onClose }: Props) {
  return (
    <>
      <div className="panel-title">
        <h2>{vehicle.id}</h2>
        <button onClick={onClose}>Close</button>
      </div>
      <dl>
        <dt>Speed</dt>
        <dd>
          {Math.round(vehicle.speedKmh)} km/h {vehicle.stopped && "(stopped)"}
        </dd>
        <dt>Position</dt>
        <dd>
          {vehicle.lat.toFixed(5)}, {vehicle.lng.toFixed(5)}
        </dd>
        <dt>Route</dt>
        <dd>{vehicle.route}</dd>
      </dl>
      <h3>Speed in the last 2 minutes (km/h)</h3>
      <SpeedChart history={history} vehicleId={vehicle.id} />
      <h3>Time spent moving and stopped</h3>
      <TimeChart movingS={vehicle.movingS} stoppedS={vehicle.stoppedS} />
    </>
  );
}
