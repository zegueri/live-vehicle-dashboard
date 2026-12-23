import "./style.css";
import { useSimulation } from "./useSimulation.ts";

const NOTICES = {
  starting: "Connecting to the server. If it was asleep, it needs up to one minute to start.",
  lost: "Connection lost. Trying again every 2 seconds. The simulation will start from the beginning.",
};

// The whole page: only the title and the state of the connection for now.
export function App() {
  const { status } = useSimulation();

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
      </main>
    </>
  );
}
