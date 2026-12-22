import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_VEHICLES, type Command, type Vehicle } from "../shared/messages.ts";
import routes from "./routes.json" with { type: "json" };
import { Simulation } from "./simulation.ts";

const TEN_MINUTES = 6000; // ticks of 0.1 second

// A simulation with as many cars as allowed
function fullSimulation() {
  const simulation = new Simulation();
  for (let i = 0; i < MAX_VEHICLES; i++) simulation.obey({ type: "add" });
  return simulation;
}

// Distance between two places in metres. Good enough for a few hundred metres.
function metres(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  return Math.hypot((a.lat - b.lat) * 111_200, (a.lng - b.lng) * 72_200);
}

// The points of the loop that this car follows
function pointsOf(car: Vehicle) {
  return routes.find((route) => route.name === car.route)!.points;
}

test("starts with five cars on five different loops", () => {
  const { vehicles } = new Simulation().snapshot();
  assert.equal(vehicles.length, 5);
  assert.equal(new Set(vehicles.map((vehicle) => vehicle.route)).size, 5);
});

test("a new car appears far from all the others, so the visitor sees it", () => {
  const simulation = new Simulation();
  for (let i = 0; i < 100; i++) simulation.tick();
  for (let n = 5; n < MAX_VEHICLES; n++) {
    simulation.obey({ type: "add" });
    const { vehicles } = simulation.snapshot();
    const nearest = Math.min(...vehicles.slice(0, n).map((other) => metres(other, vehicles[n])));
    assert.ok(nearest > 200, `car-${n + 1} appears ${Math.round(nearest)} metres from another car`);
  }
});

test("cars never jump and never brake harder than a real car", () => {
  const simulation = fullSimulation();
  let before = simulation.snapshot().vehicles;
  for (let i = 0; i < TEN_MINUTES; i++) {
    simulation.tick();
    const now = simulation.snapshot().vehicles;
    now.forEach((car, n) => {
      const change = (car.speedKmh - before[n].speedKmh) / 3.6 / 0.1; // m/s²
      assert.ok(change < 2 && change > -4.5, `${car.id} changes speed by ${change} m/s²`);
      assert.ok(metres(before[n], car) <= car.speedKmh / 36 + 0.3, `${car.id} jumped`);
    });
    before = now;
  }
});

test("cars slow down before slower roads and turns", () => {
  const simulation = new Simulation();
  for (let i = 0; i < TEN_MINUTES; i++) {
    simulation.tick();
    for (const car of simulation.snapshot().vehicles) {
      // The point just behind the car has the heading of the car and gives the speed limit.
      const near = pointsOf(car).filter((point) => point.heading === car.heading && metres(point, car) < 10.5);
      const limitKmh = Math.max(...near.map((point) => point.speed)) * 3.6;
      assert.ok(car.speedKmh < limitKmh + 2, `${car.id} drives at ${car.speedKmh} instead of ${limitKmh} km/h`);
    }
  }
});

test("cars stop at red lights, then drive on", () => {
  const simulation = fullSimulation();
  for (let i = 0; i < TEN_MINUTES; i++) {
    simulation.tick();
    const { timeS, vehicles } = simulation.snapshot();
    for (const car of vehicles) {
      for (const point of pointsOf(car)) {
        if (car.stopped || point.light === undefined || metres(point, car) > 1.5) continue;
        // On a two-way street, the light of the other direction does not count.
        const sameDirection = Math.cos(((point.heading - car.heading) * Math.PI) / 180) > 0;
        const redForLong = (timeS + point.light + 75) % 80 < 35; // for 5 to 40 seconds
        assert.ok(!(sameDirection && redForLong), `${car.id} passed a red light at ${timeS} s`);
      }
    }
  }
  // A lucky car can meet only green lights, so most cars must have stopped, not all of them.
  const { vehicles } = simulation.snapshot();
  assert.ok(vehicles.filter((car) => car.stoppedS > 5).length > 20);
  assert.ok(vehicles.every((car) => car.movingS > 200));
});

test("two cars of the same loop never overlap", () => {
  const simulation = fullSimulation();
  for (let i = 0; i < TEN_MINUTES; i++) {
    simulation.tick();
    const { vehicles } = simulation.snapshot();
    for (const a of vehicles) {
      for (const b of vehicles) {
        if (a.id >= b.id || a.route !== b.route || a.heading !== b.heading) continue;
        assert.ok(metres(a, b) > 5, `${a.id} and ${b.id} overlap`);
      }
    }
  }
});

test("5x moves time five times faster, but the cars drive in the same way", () => {
  const normal = new Simulation();
  const fast = new Simulation();
  fast.obey({ type: "timeScale", value: 5 });
  for (let i = 0; i < 500; i++) normal.tick();
  for (let i = 0; i < 100; i++) fast.tick();
  assert.equal(normal.snapshot().timeS, 50);
  assert.equal(fast.snapshot().timeS, 50);
  assert.deepEqual(fast.snapshot().vehicles, normal.snapshot().vehicles);
});

test("the buttons work", () => {
  const simulation = new Simulation();
  const start = simulation.snapshot().vehicles;

  simulation.tick();
  simulation.obey({ type: "pause" });
  const paused = simulation.snapshot();
  simulation.tick();
  assert.deepEqual(simulation.snapshot(), paused);

  simulation.obey({ type: "add" });
  assert.equal(simulation.snapshot().vehicles.at(-1)!.id, "car-6");

  simulation.obey({ type: "reset" });
  assert.equal(simulation.snapshot().timeS, 0);
  assert.deepEqual(simulation.snapshot().vehicles, start);

  simulation.obey({ type: "start" });
  simulation.tick();
  assert.equal(simulation.snapshot().timeS, 0.1);
});

test("the number of cars has a limit, and wrong commands change nothing", () => {
  const simulation = fullSimulation();
  const before = simulation.snapshot();
  assert.equal(before.vehicles.length, MAX_VEHICLES);
  simulation.obey({ type: "timeScale", value: 1000 });
  simulation.obey({ type: "explode" } as unknown as Command);
  assert.deepEqual(simulation.snapshot(), before);
});
