# Live vehicles around Belval

Simulated cars drive on the real roads of Belval and Esch-sur-Alzette, on a live map, with live charts for each car.

**Live app:** https://live-vehicle-dashboard.vercel.app

![The map with its cars, and the details of one car on the right](docs/screenshot.jpg)

Click a car to see its details. Blue cars are moving. Orange cars are stopped, at a red light or behind another car. 2x and 5x make the time go faster, not the cars: a car at 40 km/h still drives at 40 km/h.

## Run it

You need [Node.js](https://nodejs.org) 24 or newer.

```
npm install
npm run dev
```

Then open http://localhost:5173. The server uses port 3000.

`npm test` runs the tests. `npm run build` checks the types and builds the page in `dist`.

To put it online, a Node host runs the server with `npm start`, and a static host serves the files in `dist`. The page connects to the server written in `client/.env.production`, so change this address before the build if you use your own server.

## How it works

```mermaid
sequenceDiagram
    participant Page as Page (React)
    participant Server as Server (Node)
    Page->>Server: opens a WebSocket
    Note over Server: starts a simulation for this visitor
    loop 10 times per second
        Server->>Page: all the cars, with their place and speed
    end
    Page->>Server: a button was pressed, like {"type":"pause"}
```

The server moves the cars. The page only draws what it receives, and a button changes when the next message confirms it.

To read the code, start with `shared/messages.ts`, the messages that both sides use. In `server`, `index.ts` talks to the pages and `simulation.ts` moves the cars. In `client`, `useSimulation.ts` keeps the connection and `App.tsx` puts the page together. In `index.ts`, `simulation.ts` and `useSimulation.ts`, search `STEP` to follow the code in order.

## Technology choices

- **WebSockets, not REST polling.** The cars move all the time, so the page needs new positions 10 times per second. With polling, it would have to send 10 requests per second. With a WebSocket, one connection stays open and the server sends each position when it is ready. The price: the page must notice a lost connection itself. After 5 seconds of silence, it tries again every 2 seconds, and a message on the map says so.
- **One simulation for each visitor.** With a shared one, a visitor could pause or reset the cars of everybody. With real vehicles it would be the opposite: one state, the same for all.
- **TypeScript on both sides, without Express.** Both sides import the same file for their messages, so TypeScript reports an error when they do not agree. The server has no REST routes, so Node and the small library `ws` are enough.
- **Leaflet.** It is made for this: some markers on a flat OpenStreetMap map. MapLibre is better for thousands of vehicles or a 3D view.
- **Recharts.** Its charts are React components, like the rest of the page. The browser downloads it at the first click on a car, so the map opens faster.
- **Time moving and stopped, as the second chart.** Cars stop at red lights and wait behind each other. This chart shows how long they stand still, which says more about traffic than a distance.
- **Real roads, saved in the project.** OSRM gave the roads and OpenStreetMap the traffic lights. `npm run routes` saved them once in `server/routes.json`, so the app does not depend on these free services.
- **Vercel for the page, Railway for the server.** The page is only files. The server must run all the time to keep the connections open.

## Known limitations

- The places of the traffic lights are real, but their timing is invented: 40 seconds red, then 40 seconds green. The speeds are not measured: OSRM estimates them, mostly as 80% of the speed limit, so 40 km/h on a road limited to 50.
- A car sees only the cars of its own loop, so two cars of different loops can overlap on a shared road.
- The server saves nothing. After a lost connection, the simulation starts again from the beginning.
- Some free hosts put a server to sleep when nobody uses it. The page then says that it is waiting for the server, and connects when the server is ready.
- There is no login and no limit on the number of visitors. On my PC (Core i5-14600KF), 50 visitors with 30 cars each at 5x use about 5% of one processor core.
- The map comes from the public server of OpenStreetMap, which is free but gives no guarantee.

## Credits

Map and road data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. Routes by [OSRM](https://project-osrm.org).
