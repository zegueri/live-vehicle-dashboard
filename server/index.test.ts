import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import type { Command, Snapshot } from "../shared/messages.ts";

process.env.PORT = "0"; // any free port
const { server } = await import("./index.ts");
if (!server.listening) await once(server, "listening");
const { port } = server.address() as AddressInfo;
after(() => server.close());

// Connects like the page does
async function connect() {
  const socket = new WebSocket(`ws://localhost:${port}`);
  await once(socket, "open");
  return {
    socket,
    send: (command: Command) => socket.send(JSON.stringify(command)),
    nextSnapshot: async (): Promise<Snapshot> => JSON.parse((await once(socket, "message"))[0].data),
  };
}

test("a page receives moving cars about 10 times per second", async () => {
  const page = await connect();
  const first = await page.nextSnapshot();
  const start = performance.now();
  for (let i = 0; i < 9; i++) await page.nextSnapshot();
  const last = await page.nextSnapshot();
  const elapsedS = (performance.now() - start) / 1000;
  assert.ok(Math.abs(last.timeS - first.timeS - 1) < 0.01, `${last.timeS - first.timeS} simulated seconds`);
  assert.ok(elapsedS > 0.9 && elapsedS < 3, `10 messages took ${elapsedS} seconds`);
  assert.notEqual(last.vehicles[0].lat, first.vehicles[0].lat);
  page.socket.close();
});

test("each page has its own simulation", async () => {
  const [mine, other] = await Promise.all([connect(), connect()]);
  mine.send({ type: "pause" });
  mine.send({ type: "add" });
  for (let i = 0; i < 3; i++) await mine.nextSnapshot();
  const [paused, running] = await Promise.all([mine.nextSnapshot(), other.nextSnapshot()]);
  assert.equal(paused.running, false);
  assert.equal(paused.vehicles.length, 6);
  assert.equal(running.running, true);
  assert.equal(running.vehicles.length, 5);
  mine.socket.close();
  other.socket.close();
});

test("an unreadable message closes its connection, but never stops the server", async () => {
  for (const unreadable of ["this is not JSON", "null", "x".repeat(1000)]) {
    const page = await connect();
    page.socket.send(unreadable);
    await once(page.socket, "close");
  }
  const page = await connect();
  assert.equal((await page.nextSnapshot()).vehicles.length, 5);
  page.socket.close();
});

test("a normal web request gets a short answer", async () => {
  const response = await fetch(`http://localhost:${port}`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /server is running/);
});
