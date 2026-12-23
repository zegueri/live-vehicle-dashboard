import { divIcon, type Marker as LeafletMarker } from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import type { Vehicle } from "../shared/messages.ts";

type Props = {
  vehicles: Vehicle[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

// The five loops: Belval on the left, Esch-sur-Alzette on the right. The map picks the closest
// zoom that shows all of them, whatever the size of the screen.
const AREA: [number, number][] = [
  [49.4907, 5.9413],
  [49.5092, 5.9883],
];

// The map with one marker per car.
export function VehicleMap({ vehicles, selectedId, onSelect }: Props) {
  return (
    <MapContainer bounds={AREA} className="map">
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />
      {vehicles.map((vehicle) => (
        <VehicleMarker
          key={vehicle.id}
          vehicle={vehicle}
          selected={vehicle.id === selectedId}
          onSelect={onSelect}
        />
      ))}
    </MapContainer>
  );
}

// A round marker with an arrow. The style sheet turns the arrow and changes the colour.
const CAR_ICON = divIcon({
  className: "car",
  iconSize: [30, 30],
  html: '<svg viewBox="0 0 30 30"><circle cx="15" cy="15" r="12"/><path d="M15 7l6 14-6-3-6 3z"/></svg>',
});

type MarkerProps = { vehicle: Vehicle; selected: boolean; onSelect: (id: string) => void };

// One car. Its element stays the same and only its style changes: a new icon 10 times per second
// would replace the element under the mouse, and clicks would be lost.
function VehicleMarker({ vehicle, selected, onSelect }: MarkerProps) {
  const markerRef = useRef<LeafletMarker>(null);

  useEffect(() => {
    const element = markerRef.current?.getElement();
    element?.style.setProperty("--heading", `${vehicle.heading}deg`);
    element?.classList.toggle("stopped", vehicle.stopped);
    element?.classList.toggle("selected", selected);
  }, [vehicle, selected]);

  return (
    <Marker
      ref={markerRef}
      icon={CAR_ICON}
      position={[vehicle.lat, vehicle.lng]}
      title={vehicle.id}
      eventHandlers={{
        click: () => onSelect(vehicle.id),
        // Leaflet sends no click when the user presses Enter or Space on a marker
        keypress: ({ originalEvent }) => {
          if (["Enter", " "].includes(originalEvent.key)) onSelect(vehicle.id);
        },
      }}
    />
  );
}
