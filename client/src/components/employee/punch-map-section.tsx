import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Circle, useMap } from "react-leaflet";
import { Icon, LatLngBounds } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Location } from "@shared/schema";

const employeeIcon = new Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const workLocationIcon = new Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

export interface NearbyLocation {
  location: Location;
  distance: number;
}

function MapBoundsHandler({ 
  employeeLat, 
  employeeLng, 
  locationLat, 
  locationLng 
}: { 
  employeeLat: number; 
  employeeLng: number; 
  locationLat?: number | null; 
  locationLng?: number | null;
}) {
  const map = useMap();
  
  useEffect(() => {
    if (locationLat !== null && locationLat !== undefined && locationLng !== null && locationLng !== undefined) {
      const bounds = new LatLngBounds(
        [Math.min(employeeLat, locationLat) - 0.002, Math.min(employeeLng, locationLng) - 0.002],
        [Math.max(employeeLat, locationLat) + 0.002, Math.max(employeeLng, locationLng) + 0.002]
      );
      map.fitBounds(bounds, { padding: [30, 30] });
    } else {
      map.setView([employeeLat, employeeLng], 16);
    }
  }, [map, employeeLat, employeeLng, locationLat, locationLng]);
  
  return null;
}

interface PunchMapSectionProps {
  latitude: number;
  longitude: number;
  nearestLocation: NearbyLocation | null;
  isWithinGeofence: boolean;
}

export function PunchMapSection({ latitude, longitude, nearestLocation, isWithinGeofence }: PunchMapSectionProps) {
  return (
    <div className="mx-4 mb-4 rounded-xl overflow-hidden border" style={{ height: "200px" }}>
      <MapContainer
        center={[latitude, longitude]}
        zoom={16}
        style={{ height: "100%", width: "100%" }}
        zoomControl={false}
        attributionControl={false}
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        
        <MapBoundsHandler
          employeeLat={latitude}
          employeeLng={longitude}
          locationLat={nearestLocation?.location.latitude}
          locationLng={nearestLocation?.location.longitude}
        />

        <Marker 
          position={[latitude, longitude]} 
          icon={employeeIcon}
        />

        {nearestLocation && (
          <>
            <Circle
              center={[nearestLocation.location.latitude, nearestLocation.location.longitude]}
              radius={nearestLocation.location.radius}
              pathOptions={{
                color: isWithinGeofence ? "#22c55e" : "#ef4444",
                fillColor: isWithinGeofence ? "#22c55e" : "#ef4444",
                fillOpacity: 0.2,
                weight: 2,
              }}
            />
            <Marker
              position={[nearestLocation.location.latitude, nearestLocation.location.longitude]}
              icon={workLocationIcon}
            />
          </>
        )}
      </MapContainer>
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-background/90 backdrop-blur-sm px-3 py-1 rounded-full text-sm font-medium z-[500]" style={{ position: "relative", marginTop: "-40px" }}>
        {isWithinGeofence ? (
          <span className="text-green-600">You are in range.</span>
        ) : nearestLocation ? (
          <span className="text-destructive">{nearestLocation.distance}m away</span>
        ) : (
          <span className="text-muted-foreground">No work location set</span>
        )}
      </div>
    </div>
  );
}
