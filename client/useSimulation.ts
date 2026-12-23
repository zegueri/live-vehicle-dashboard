// The connection with the server.
//
// STEP 1: connect when the page opens
// STEP 2: 10 times per second, keep the latest snapshot for the map and the history for the charts
// STEP 3: when the connection closes or stays silent, say it and try again every 2 seconds
// STEP 4: send the commands of the buttons

import { useEffect, useRef, useState } from "react";
import type { Command, Snapshot } from "../shared/messages.ts";
import { addToHistory } from "./history.ts";

const SERVER_URL: string = import.meta.env.VITE_SERVER_URL ?? "ws://localhost:3000";
const RETRY_MS = 2000;
const SILENCE_MS = 5000; // the server sends 10 messages per second, so 5 seconds of silence is a problem

// What the page shows before the first message of the server
const EMPTY: Snapshot = { timeS: 0, running: false, timeScale: 1, vehicles: [] };

type Status = "starting" | "connected" | "lost";

// Gives the page all it needs from the server: the state, the history and a way to send commands.
export function useSimulation() {
  const [status, setStatus] = useState<Status>("starting");
  const [snapshot, setSnapshot] = useState(EMPTY);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    // STEP 1: in development, React starts this effect, stops it and starts it again.
    // With this short wait, the first start is cancelled before it opens a useless connection.
    let timer = setTimeout(connect);

    // Opens a connection and says what to do when something arrives
    function connect() {
      const socket = new WebSocket(SERVER_URL);
      socketRef.current = socket;
      socket.onopen = () => setStatus("connected");
      socket.onclose = reconnect; // also called when the server does not answer at all

      // STEP 2
      socket.onmessage = (event) => {
        const latest: Snapshot = JSON.parse(event.data);
        setSnapshot(latest);
        setHistory((history) => addToHistory(history, latest));

        // When the Wi-Fi is lost or the computer sleeps, nobody closes the connection: it stays silent.
        clearTimeout(timer);
        timer = setTimeout(reconnect, SILENCE_MS);
      };
    }

    // STEP 3
    function reconnect() {
      disconnect();
      setStatus((status) => (status === "starting" ? "starting" : "lost"));
      timer = setTimeout(connect, RETRY_MS);
    }

    // Leaves the connection at once. A silent server would never answer, so we do not wait for "close".
    function disconnect() {
      clearTimeout(timer);
      if (!socketRef.current) return;
      socketRef.current.onclose = null;
      socketRef.current.close();
    }

    return disconnect;
  }, []);

  // STEP 4
  function send(command: Command) {
    socketRef.current?.send(JSON.stringify(command));
  }

  return { status, snapshot, history, send };
}
