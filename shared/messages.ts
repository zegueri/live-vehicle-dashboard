// The messages between the page and the server. Both sides import this file, so they always agree.

export const TIME_SCALES = [1, 2, 5]; // simulated seconds per real second
export const MAX_VEHICLES = 30;

// Page -> server: a button was pressed
export type Command =
  | { type: "start" }
  | { type: "pause" }
  | { type: "reset" }
  | { type: "add" }
  | { type: "timeScale"; value: number };

// Server -> page, 10 times per second: the whole state of the simulation
export type Snapshot = {
  timeS: number; // simulated seconds since the last reset
  running: boolean;
  timeScale: number;
  vehicles: Vehicle[];
};

export type Vehicle = {
  id: string;
  route: string; // for example "Belval campus"
  lat: number;
  lng: number;
  heading: number; // degrees: 0 = north, 90 = east
  speedKmh: number;
  stopped: boolean;
  movingS: number; // simulated seconds spent moving since the car was added
  stoppedS: number; // simulated seconds spent stopped since the car was added
};
