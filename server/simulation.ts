// The simulation: where each car is and how fast it drives. It knows nothing about the network.
//
// STEP 1: place the first five cars, one on each loop
// STEP 2: move time forward in small steps of 0.1 second
// STEP 3: for each car, look 100 metres ahead and choose a safe speed
// STEP 4: obey the buttons of the page
// STEP 5: describe all the cars in one snapshot for the page

import { MAX_VEHICLES, TIME_SCALES, type Command, type Snapshot } from "../shared/messages.ts";
import savedRoutes from "./routes.json" with { type: "json" };

// A closed loop with one point every `spacing` metres (about 10)
type Route = { name: string; spacing: number; points: Point[] };
type Point = {
  lat: number;
  lng: number;
  heading: number; // direction to the next point, in degrees
  speed: number; // highest speed until the next point, in m/s
  light?: number; // there is a traffic light here; the number shifts its red phase
};

type Car = {
  id: string;
  route: Route;
  position: number; // metres from the start of the loop
  speed: number; // m/s
  movingS: number;
  stoppedS: number;
};

const ROUTES: Route[] = savedRoutes;
const STEP_S = 0.1;
const ACCELERATION = 1.5; // m/s²
const BRAKING = 2; // m/s², normal braking
const HARD_BRAKING = 4; // m/s², the most a driver accepts when a light turns red
const LOOK_AHEAD = 100; // metres, enough to stop from 72 km/h with normal braking
const LIGHT_GAP = 3; // metres between a stopped car and the light
const CAR_GAP = 8; // metres between two stopped cars, from front to front
const TIME_GAP_S = 1; // when it drives, a car stays one more second behind the car in front
const LIGHT_CYCLE_S = 80; // each light is red for 40 seconds, then green for 40 seconds
const RED_S = 40;
const STOPPED_BELOW = 0.5; // m/s

export class Simulation {
  private timeS = 0;
  private running = true;
  private timeScale = 1;
  private cars: Car[] = [];

  constructor() {
    this.reset();
  }

  // STEP 1: back to time 0 with one car on each loop. Pause and speed stay as the visitor left them.
  private reset() {
    this.timeS = 0;
    this.cars = [];
    ROUTES.forEach((route) => this.addCar([route]));
  }

  // Puts one more car at the emptiest place of these loops: the point whose nearest car is the
  // farthest away. So the visitor sees the new car.
  private addCar(routes: Route[]) {
    if (this.cars.length === MAX_VEHICLES) return;
    const others = this.snapshot().vehicles;
    let best = { route: routes[0], position: 0, room: -1 };
    for (const route of routes) {
      route.points.forEach((point, i) => {
        const room = Math.min(...others.map((other) => metresBetween(point, other))); // to the nearest car
        if (room > best.room) best = { route, position: i * route.spacing, room };
      });
    }
    const { route, position } = best;
    this.cars.push({ id: `car-${this.cars.length + 1}`, route, position, speed: 0, movingS: 0, stoppedS: 0 });
  }

  // STEP 2: called 10 times per second. At 5x it makes five small steps, not one big step,
  // so the cars brake and turn exactly as they do at 1x.
  tick() {
    if (!this.running) return;
    for (let i = 0; i < this.timeScale; i++) {
      this.timeS += STEP_S;
      this.cars.forEach((car) => this.move(car));
    }
  }

  // Moves one car by one step. Its speed cannot change faster than a real car allows.
  private move(car: Car) {
    const fastest = car.speed + ACCELERATION * STEP_S;
    const slowest = car.speed - HARD_BRAKING * STEP_S;
    car.speed = Math.max(slowest, Math.min(fastest, this.safeSpeed(car)));
    car.position = (car.position + car.speed * STEP_S) % loopLength(car.route);
    if (car.speed < STOPPED_BELOW) car.stoppedS += STEP_S;
    else car.movingS += STEP_S;
  }

  // STEP 3: the highest speed that still lets the car brake in time for everything it sees
  // in the next 100 metres: a slower road, a turn, a red light or another car of its loop.
  private safeSpeed(car: Car) {
    const { points, spacing } = car.route;
    const here = Math.floor(car.position / spacing);
    let speed = points[here % points.length].speed;

    for (let i = here + 1; i * spacing < car.position + LOOK_AHEAD; i++) {
      const point = points[i % points.length];
      const distance = i * spacing - car.position;
      speed = Math.min(speed, brakingSpeed(point.speed, distance));

      // A car that is too close to stop when the light turns red drives on.
      const canStop = distance > car.speed ** 2 / (2 * HARD_BRAKING);
      if (point.light !== undefined && isRed(point.light, this.timeS) && canStop) {
        speed = Math.min(speed, brakingSpeed(0, distance - LIGHT_GAP));
      }
    }

    // Keep a safe distance behind the car in front.
    for (const other of this.cars) {
      if (other === car || other.route !== car.route) continue;
      const distance = (other.position - car.position + loopLength(car.route)) % loopLength(car.route);
      if (distance < LOOK_AHEAD) {
        speed = Math.min(speed, brakingSpeed(other.speed, distance - CAR_GAP - car.speed * TIME_GAP_S));
      }
    }
    return speed;
  }

  // STEP 4: a command comes from the internet, so unknown types and values are ignored.
  obey(command: Command) {
    switch (command.type) {
      case "start":
        this.running = true;
        break;
      case "pause":
        this.running = false;
        break;
      case "reset":
        this.reset();
        break;
      case "add":
        this.addCar(ROUTES);
        break;
      case "timeScale":
        if (TIME_SCALES.includes(command.value)) this.timeScale = command.value;
    }
  }

  // STEP 5: a car is somewhere between two points of its loop, so its place is computed between them.
  snapshot(): Snapshot {
    const vehicles = this.cars.map((car) => {
      const { points, spacing } = car.route;
      const here = Math.floor(car.position / spacing);
      const part = car.position / spacing - here; // 0 = at the point behind the car, 1 = at the next one
      const from = points[here % points.length];
      const to = points[(here + 1) % points.length];
      return {
        id: car.id,
        route: car.route.name,
        lat: round(from.lat + (to.lat - from.lat) * part, 6),
        lng: round(from.lng + (to.lng - from.lng) * part, 6),
        heading: from.heading,
        speedKmh: round(car.speed * 3.6, 1),
        stopped: car.speed < STOPPED_BELOW,
        movingS: round(car.movingS, 1),
        stoppedS: round(car.stoppedS, 1),
      };
    });
    return { timeS: round(this.timeS, 1), running: this.running, timeScale: this.timeScale, vehicles };
  }
}

// Length of a loop in metres. Example: 89 points, one every 10 metres, are 890 metres.
function loopLength(route: Route) {
  return route.spacing * route.points.length;
}

// Highest speed (m/s) from which a car can slow down to `target` within `distance` metres.
// Example: to stop within 25 metres, sqrt(0 + 2 × 2 × 25) = 10 m/s, so 36 km/h.
function brakingSpeed(target: number, distance: number) {
  return Math.sqrt(Math.max(0, target ** 2 + 2 * BRAKING * distance));
}

// Example: light number 20 is red from second 60 to second 100, then again 80 seconds later.
function isRed(light: number, timeS: number) {
  return (timeS + light) % LIGHT_CYCLE_S < RED_S;
}

// Example: round(49.50271234, 6) = 49.502712. Six decimals of a degree are about 0.1 metre.
function round(value: number, decimals: number) {
  return Number(value.toFixed(decimals));
}

// Metres between two places around Esch: one degree is 111 km to the north, but 72 km to the east.
function metresBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  return Math.hypot((a.lat - b.lat) * 111_200, (a.lng - b.lng) * 72_200);
}
