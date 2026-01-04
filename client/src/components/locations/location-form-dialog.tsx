import { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Circle, useMapEvents, useMap } from "react-leaflet";
import { Icon } from "leaflet";
import { Save } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { LoadingSpinner } from "@/components/loading-spinner";
import { AddressSearchBox } from "./address-search-box";
import type { Location, LocationFormData } from "./types";
import "leaflet/dist/leaflet.css";

const defaultIcon = new Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

const createLocationSchema = z.object({
  name: z.string().min(1, "Location name is required"),
  address: z.string().optional(),
  latitude: z.number({ required_error: "Click on map to set location" }),
  longitude: z.number({ required_error: "Click on map to set location" }),
  radius: z.number().min(10).max(1000).default(50),
});

function MapClickHandler({ onLocationSelect }: { onLocationSelect: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function MapCenterController({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

interface LocationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingLocation: Location | null;
  defaultCenter: [number, number];
  onSubmit: (data: LocationFormData) => void;
  isPending: boolean;
}

export function LocationFormDialog({
  open,
  onOpenChange,
  editingLocation,
  defaultCenter,
  onSubmit,
  isPending,
}: LocationFormDialogProps) {
  const [selectedPosition, setSelectedPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>(defaultCenter);

  const form = useForm<LocationFormData>({
    resolver: zodResolver(createLocationSchema),
    defaultValues: {
      name: "",
      address: "",
      radius: 50,
    },
  });

  useEffect(() => {
    if (open && editingLocation) {
      setSelectedPosition({ lat: editingLocation.latitude, lng: editingLocation.longitude });
      setMapCenter([editingLocation.latitude, editingLocation.longitude]);
      form.reset({
        name: editingLocation.name,
        address: editingLocation.address || "",
        latitude: editingLocation.latitude,
        longitude: editingLocation.longitude,
        radius: editingLocation.radius,
      });
    } else if (open) {
      setMapCenter(defaultCenter);
    }
  }, [open, editingLocation, defaultCenter, form]);

  useEffect(() => {
    if (selectedPosition) {
      form.setValue("latitude", selectedPosition.lat);
      form.setValue("longitude", selectedPosition.lng);
    }
  }, [selectedPosition, form]);

  const handleLocationSelect = (lat: number, lng: number) => {
    setSelectedPosition({ lat, lng });
  };

  const handleAddressSelect = (lat: number, lng: number, address: string) => {
    setSelectedPosition({ lat, lng });
    setMapCenter([lat, lng]);
    form.setValue("address", address.split(",").slice(0, 3).join(","));
  };

  const handleClose = () => {
    onOpenChange(false);
    setSelectedPosition(null);
    form.reset();
  };

  const handleSubmit = (data: LocationFormData) => {
    onSubmit(data);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editingLocation ? "Edit Location" : "Add Work Location"}</DialogTitle>
          <DialogDescription>
            Search for an address or click on the map to set the location
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Search Address</label>
              <AddressSearchBox 
                onSelect={handleAddressSelect}
                placeholder="Search for an address..."
              />
            </div>
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Location Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., Main Office" {...field} data-testid="input-location-name" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address</FormLabel>
                  <FormControl>
                    <Input placeholder="123 Main St, City, State" {...field} data-testid="input-location-address" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="radius"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Geofence Radius (meters)</FormLabel>
                  <FormControl>
                    <Input 
                      type="number" 
                      min={10} 
                      max={1000} 
                      {...field}
                      onChange={(e) => field.onChange(parseInt(e.target.value))}
                      data-testid="input-location-radius" 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="h-48 rounded-md overflow-hidden border">
              <MapContainer
                center={mapCenter}
                zoom={15}
                style={{ height: "100%", width: "100%" }}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapCenterController center={mapCenter} />
                <MapClickHandler onLocationSelect={handleLocationSelect} />
                {selectedPosition && (
                  <>
                    <Marker 
                      position={[selectedPosition.lat, selectedPosition.lng]} 
                      icon={defaultIcon}
                    />
                    <Circle
                      center={[selectedPosition.lat, selectedPosition.lng]}
                      radius={form.watch("radius") || 50}
                      pathOptions={{ color: "blue", fillColor: "blue", fillOpacity: 0.2 }}
                    />
                  </>
                )}
              </MapContainer>
            </div>
            {selectedPosition && (
              <p className="text-sm text-muted-foreground">
                Selected: {selectedPosition.lat.toFixed(6)}, {selectedPosition.lng.toFixed(6)}
              </p>
            )}
            {!selectedPosition && (
              <p className="text-sm text-muted-foreground">
                Click on the map to set the location
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={!selectedPosition || isPending}
                data-testid="button-save-location"
              >
                {isPending ? (
                  <LoadingSpinner className="h-4 w-4 mr-2" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                {editingLocation ? "Update Location" : "Save Location"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
