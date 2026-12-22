// The server: every visitor gets a private simulation, sent over a WebSocket.
//
// STEP 1: a page connects and gets a new simulation
// STEP 2: 10 times per second, move the cars and send them to the page
// STEP 3: a command arrives from the page (pause, add...), pass it to the simulation
// STEP 4: the page leaves, stop its simulation

import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { Simulation } from "./simulation.ts";

const PORT = Number(process.env.PORT ?? 3000); // the host gives its own port
const TICK_MS = 100;

// Opening the address of the server in a browser shows this text, to check that it is running.
export const server = createServer((_request, response) => {
  response.end("The vehicle server is running. The dashboard connects to it with a WebSocket.\n");
});

// Our commands are shorter than 100 bytes, so a longer message is refused.
const sockets = new WebSocketServer({ server, maxPayload: 100 });

sockets.on("connection", (socket) => {
  // STEP 1
  const simulation = new Simulation();

  // STEP 2: on a slow network, skip a message instead of building a longer and longer queue
  const timer = setInterval(() => {
    simulation.tick();
    if (socket.bufferedAmount === 0) socket.send(JSON.stringify(simulation.snapshot()));
  }, TICK_MS);

  // STEP 3: anyone can connect to a public server. A message that we cannot read closes the
  // connection, so nobody can keep the server busy with them.
  socket.on("message", (message) => {
    try {
      simulation.obey(JSON.parse(String(message)));
    } catch {
      socket.terminate();
    }
  });

  // STEP 4
  socket.on("close", () => clearInterval(timer));
  socket.on("error", (error) => console.warn(`Connection problem: ${error.message}`));
});

server.listen(PORT, () => console.log(`Vehicle server ready on port ${PORT}`));
