// Builds server/routes.json: five closed loops on real roads around Belval and Esch-sur-Alzette.
// Run by hand with "npm run routes". The result is saved in the project, so the app itself never
// depends on these two public services:
//   - OSRM finds the road through a list of stops, with the usual driving speed on each piece
//   - Overpass lists the traffic lights known by OpenStreetMap
//
// STEP 1: ask for the traffic lights, then for the road of each loop
// STEP 2: put one point every 10 metres along the road
// STEP 3: slow down in the turns
// STEP 4: mark the traffic lights

import { writeFileSync } from "node:fs";

type Position = { lat: number; lng: number };
type Light = { id: number; lat: number; lon: number };

// The part of an OSRM answer that we use. One "leg" is the road between two stops.
type OsrmRoute = {
  geometry: { coordinates: [lng: number, lat: number][] };
  legs: { annotation: { distance: number[]; speed: number[] } }[];
};

const SPACING = 10; // metres between two points of a route
const SIDE_ACCELERATION = 2; // m/s², a turn that still feels comfortable
const SAME_JUNCTION = 60; // metres; lights closer than this belong to the same junction
const HEADERS = { "User-Agent": "live-vehicle-dashboard (one-off route export)" };

// Each stop is [latitude, longitude], in the middle of a street. The loop ends at its first stop.
const LOOPS: Record<string, [number, number][]> = {
  "Belval campus": [
    [49.5027, 5.9438],
    [49.5043, 5.942],
    [49.5042, 5.9448],
  ],
  "Belval - Esch": [
    [49.5068, 5.9552],
    [49.5051, 5.9609],
    [49.496, 5.9703],
    [49.4969, 5.9775],
    [49.4983, 5.9775],
    [49.4993, 5.9728],
    [49.5092, 5.9551],
    [49.5082, 5.9499],
  ],
  "Esch centre": [
    [49.4923, 5.9829],
    [49.4929, 5.9786],
    [49.4969, 5.9775],
    [49.4982, 5.9871],
  ],
  "Esch - Lallange": [
    [49.5005, 5.9868],
    [49.5042, 5.9848],
    [49.5056, 5.9795],
    [49.502, 5.9733],
    [49.4995, 5.9785],
  ],
  "Belval - Raemerich": [
    [49.5032, 5.9455],
    [49.5068, 5.9552],
    [49.5092, 5.9551],
    [49.5082, 5.9499],
    [49.5059, 5.9484],
  ],
};

// Downloads JSON and stops with a clear message when the service is busy.
async function download(url: string) {
  const response = await fetch(url, { headers: HEADERS });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}, try again later`);
  return response.json();
}

// Direction from one point to the next, in degrees: 0 = north, 90 = east.
function heading(from: Position, to: Position) {
  const north = to.lat - from.lat;
  const east = (to.lng - from.lng) * Math.cos((from.lat * Math.PI) / 180); // degrees of longitude are shorter
  return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
}

// Highest comfortable speed (m/s) when the road turns by this angle within one spacing.
// Example: 90° in 10 metres is a radius of 6.4 m, so 3.6 m/s (13 km/h).
function turnSpeed(before: number, after: number) {
  const angle = Math.abs(((after - before + 540) % 360) - 180);
  const radius = SPACING / ((angle * Math.PI) / 180);
  return Math.sqrt(SIDE_ACCELERATION * radius);
}

// STEPS 2, 3 and 4 for one loop
function buildRoute(name: string, road: OsrmRoute, lights: Light[]) {
  const corners = road.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
  const lengths = road.legs.flatMap((leg) => leg.annotation.distance);
  const speeds = road.legs.flatMap((leg) => leg.annotation.speed);

  // starts[i] is the distance from the beginning of the loop to corner i
  const starts = [0];
  for (const length of lengths) starts.push(starts.at(-1)! + length);
  const loopLength = starts.at(-1)!;

  // STEP 2: the spacing is adjusted a little, so that the last point meets the first one
  const count = Math.round(loopLength / SPACING);
  const spacing = loopLength / count;
  const places = Array.from({ length: count }, (_, k) => {
    const piece = starts.findLastIndex((start) => start <= k * spacing);
    const part = (k * spacing - starts[piece]) / lengths[piece];
    const [from, to] = [corners[piece], corners[piece + 1]];
    return {
      lat: from.lat + (to.lat - from.lat) * part,
      lng: from.lng + (to.lng - from.lng) * part,
      roadSpeed: speeds[piece],
    };
  });

  // STEP 3
  const headings = places.map((place, k) => heading(place, places[(k + 1) % count]));
  const points = places.map((place, k) => ({
    lat: Number(place.lat.toFixed(6)),
    lng: Number(place.lng.toFixed(6)),
    heading: Math.round(headings[k]),
    speed: Number(Math.min(place.roadSpeed, turnSpeed(headings.at(k - 1)!, headings[k])).toFixed(1)),
    light: undefined as number | undefined,
  }));

  // STEP 4: a light stands on a corner of the road (0.00001 degree is about 1 metre).
  // Its number, 0 to 99, shifts its red phase, so that the lights are not all red together.
  let previousLight = -Infinity;
  corners.forEach((corner, i) => {
    const light = lights.find(
      ({ lat, lon }) => Math.abs(lat - corner.lat) < 0.00001 && Math.abs(lon - corner.lng) < 0.00001,
    );
    if (!light || starts[i] - previousLight < SAME_JUNCTION) return;
    previousLight = starts[i];
    points[Math.round(starts[i] / spacing) % count].light = light.id % 100;
  });

  return { name, spacing, points };
}

// STEP 1
const overpassQuery = '[out:json];node["highway"="traffic_signals"](49.485,5.92,49.52,5.995);out skel;';
const overpass = await download(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(overpassQuery)}`);
const lights: Light[] = overpass.elements;

const routes = [];
for (const [name, stops] of Object.entries(LOOPS)) {
  const path = [...stops, stops[0]].map(([lat, lng]) => `${lng},${lat}`).join(";");
  const answer = await download(
    `https://router.project-osrm.org/route/v1/driving/${path}` +
      "?overview=full&geometries=geojson&annotations=distance,speed&continue_straight=true",
  );
  const route = buildRoute(name, answer.routes[0], lights);
  const lightCount = route.points.filter((point) => point.light !== undefined).length;
  console.log(`${name}: ${route.points.length} points, ${lightCount} traffic lights`);
  routes.push(route);
  await new Promise((resolve) => setTimeout(resolve, 1000)); // OSRM allows one request per second
}
writeFileSync(new URL("../server/routes.json", import.meta.url), JSON.stringify(routes));
