import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Circle, useMap } from "react-leaflet";
import { Icon } from "leaflet";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Location } from "./types";
import "leaflet/dist/leaflet.css";

const defaultIcon = new Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

function MapCenterController({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

interface LocationMapProps {
  locations: Location[];
  center: [number, number];
}

export function LocationMap({ locations, center }: LocationMapProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Location Map</CardTitle>
        <CardDescription>Overview of all work locations</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-96 rounded-md overflow-hidden border">
          <MapContainer
            center={center}
            zoom={13}
            style={{ height: "100%", width: "100%" }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapCenterController center={center} />
            {locations.map((location) => (
              <div key={location.id}>
                <Marker
                  position={[location.latitude, location.longitude]}
                  icon={defaultIcon}
                />
                <Circle
                  center={[location.latitude, location.longitude]}
                  radius={location.radius}
                  pathOptions={{ color: "green", fillColor: "green", fillOpacity: 0.2 }}
                />
              </div>
            ))}
          </MapContainer>
        </div>
      </CardContent>
    </Card>
  );
}
