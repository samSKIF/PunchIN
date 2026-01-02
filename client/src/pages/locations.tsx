import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MapContainer, TileLayer, Marker, Circle, useMapEvents, useMap } from "react-leaflet";
import { LatLng, Icon, Map as LeafletMap } from "leaflet";
import { MapPin, Plus, Trash2, ArrowLeft, Save, Search, Loader2, Pencil, Clock } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { AdminHeader } from "@/components/admin-header";
import { LoadingSpinner } from "@/components/loading-spinner";
import { EmptyState } from "@/components/empty-state";
import { WeeklyScheduleEditor, getDefaultSchedule } from "@/components/weekly-schedule-editor";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Location, LocationOperatingHours, DayOfWeek } from "@shared/schema";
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

type CreateLocationForm = z.infer<typeof createLocationSchema>;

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

interface SearchResult {
  lat: string;
  lon: string;
  display_name: string;
}

function AddressSearchBox({ 
  onSelect, 
  placeholder = "Search address..." 
}: { 
  onSelect: (lat: number, lng: number, address: string) => void;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const searchAddress = async (searchQuery: string) => {
    if (searchQuery.length < 3) {
      setResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=5`,
        { headers: { "Accept-Language": "en" } }
      );
      const data = await response.json();
      setResults(data);
      setShowResults(true);
    } catch (error) {
      console.error("Address search failed:", error);
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleInputChange = (value: string) => {
    setQuery(value);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      searchAddress(value);
    }, 500);
  };

  const handleSelect = (result: SearchResult) => {
    onSelect(parseFloat(result.lat), parseFloat(result.lon), result.display_name);
    setQuery(result.display_name.split(",")[0]);
    setShowResults(false);
  };

  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          type="text"
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => results.length > 0 && setShowResults(true)}
          onBlur={() => setTimeout(() => setShowResults(false), 200)}
          placeholder={placeholder}
          className="pl-10 pr-10"
          data-testid="input-address-search"
        />
        {isSearching && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
        )}
      </div>
      {showResults && results.length > 0 && (
        <div className="absolute z-50 w-full mt-1 bg-popover border rounded-md shadow-lg max-h-48 overflow-y-auto">
          {results.map((result, index) => (
            <button
              key={index}
              type="button"
              className="w-full px-3 py-2 text-left text-sm hover-elevate cursor-pointer"
              onClick={() => handleSelect(result)}
              data-testid={`search-result-${index}`}
            >
              <p className="truncate">{result.display_name}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface DaySchedule {
  dayOfWeek: DayOfWeek;
  isOpen: boolean;
  openTime: string | null;
  closeTime: string | null;
}

export default function LocationsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [hoursDialogOpen, setHoursDialogOpen] = useState(false);
  const [hoursLocation, setHoursLocation] = useState<Location | null>(null);
  const [operatingHours, setOperatingHours] = useState<DaySchedule[]>(getDefaultSchedule());
  
  const isAdmin = user?.role === "tenant_admin";
  const [selectedPosition, setSelectedPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>([40.7128, -74.006]);
  const [dialogMapCenter, setDialogMapCenter] = useState<[number, number]>([40.7128, -74.006]);

  const { data: locations, isLoading } = useQuery<Location[]>({
    queryKey: ["/api/locations"],
  });

  useEffect(() => {
    if (locations && locations.length > 0) {
      const avgLat = locations.reduce((sum, loc) => sum + loc.latitude, 0) / locations.length;
      const avgLng = locations.reduce((sum, loc) => sum + loc.longitude, 0) / locations.length;
      setMapCenter([avgLat, avgLng]);
      setDialogMapCenter([avgLat, avgLng]);
    } else {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            const newCenter: [number, number] = [position.coords.latitude, position.coords.longitude];
            setMapCenter(newCenter);
            setDialogMapCenter(newCenter);
          },
          () => {}
        );
      }
    }
  }, [locations]);

  const createLocationMutation = useMutation({
    mutationFn: async (data: CreateLocationForm) => {
      const response = await apiRequest("POST", "/api/locations", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/locations"] });
      toast({
        title: "Location created",
        description: "The new work location has been added.",
      });
      handleCloseDialog();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create location. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateLocationMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: CreateLocationForm }) => {
      const response = await apiRequest("PATCH", `/api/locations/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/locations"] });
      toast({
        title: "Location updated",
        description: "The location has been updated.",
      });
      handleCloseDialog();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update location. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteLocationMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/locations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/locations"] });
      toast({
        title: "Location deleted",
        description: "The location has been removed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete location. Please try again.",
        variant: "destructive",
      });
    },
  });

  const saveOperatingHoursMutation = useMutation({
    mutationFn: async ({ locationId, hours }: { locationId: string; hours: DaySchedule[] }) => {
      const response = await apiRequest("PUT", `/api/locations/${locationId}/operating-hours`, { hours });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/locations"] });
      toast({
        title: "Operating hours saved",
        description: "The location's operating hours have been updated.",
      });
      setHoursDialogOpen(false);
      setHoursLocation(null);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save operating hours. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleOpenHoursDialog = async (location: Location) => {
    setHoursLocation(location);
    try {
      const response = await fetch(`/api/locations/${location.id}/operating-hours`, {
        credentials: "include",
      });
      if (response.ok) {
        const data = await response.json();
        if (data.length > 0) {
          const mapped = data.map((h: LocationOperatingHours) => ({
            dayOfWeek: h.dayOfWeek,
            isOpen: h.isOpen,
            openTime: h.openTime,
            closeTime: h.closeTime,
          }));
          setOperatingHours(mapped);
        } else {
          setOperatingHours(getDefaultSchedule());
        }
      } else {
        setOperatingHours(getDefaultSchedule());
      }
    } catch {
      setOperatingHours(getDefaultSchedule());
    }
    setHoursDialogOpen(true);
  };

  const handleSaveOperatingHours = () => {
    if (hoursLocation) {
      saveOperatingHoursMutation.mutate({
        locationId: hoursLocation.id,
        hours: operatingHours,
      });
    }
  };

  const form = useForm<CreateLocationForm>({
    resolver: zodResolver(createLocationSchema),
    defaultValues: {
      name: "",
      address: "",
      radius: 50,
    },
  });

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
    setDialogMapCenter([lat, lng]);
    form.setValue("address", address.split(",").slice(0, 3).join(","));
  };

  const handleEditLocation = (location: Location) => {
    setEditingLocation(location);
    setSelectedPosition({ lat: location.latitude, lng: location.longitude });
    setDialogMapCenter([location.latitude, location.longitude]);
    form.reset({
      name: location.name,
      address: location.address || "",
      latitude: location.latitude,
      longitude: location.longitude,
      radius: location.radius,
    });
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingLocation(null);
    setSelectedPosition(null);
    form.reset();
  };

  const onSubmit = (data: CreateLocationForm) => {
    if (editingLocation) {
      updateLocationMutation.mutate({ id: editingLocation.id, data });
    } else {
      createLocationMutation.mutate(data);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <AdminHeader
        showBackButton
        pageTitle="Work Locations"
        pageDescription="Manage work locations for employee check-in"
      />

      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
              <div>
                <CardTitle>Locations</CardTitle>
                <CardDescription>Manage work locations for employee check-in</CardDescription>
              </div>
              {isAdmin && (
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button data-testid="button-add-location">
                    <Plus className="h-4 w-4 mr-2" />
                    Add Location
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>{editingLocation ? "Edit Location" : "Add Work Location"}</DialogTitle>
                    <DialogDescription>
                      Search for an address or click on the map to set the location
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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
                          center={dialogMapCenter}
                          zoom={15}
                          style={{ height: "100%", width: "100%" }}
                        >
                          <TileLayer
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                          />
                          <MapCenterController center={dialogMapCenter} />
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
                        <Button type="button" variant="outline" onClick={handleCloseDialog}>
                          Cancel
                        </Button>
                        <Button 
                          type="submit" 
                          disabled={!selectedPosition || createLocationMutation.isPending || updateLocationMutation.isPending}
                          data-testid="button-save-location"
                        >
                          {(createLocationMutation.isPending || updateLocationMutation.isPending) ? (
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
              )}
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <LoadingSpinner />
                </div>
              ) : !locations || locations.length === 0 ? (
                <EmptyState
                  icon={MapPin}
                  title="No locations yet"
                  description="Add your first work location to enable geofenced check-ins"
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Address</TableHead>
                      <TableHead className="text-center">Radius</TableHead>
                      {isAdmin && <TableHead className="w-12"></TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {locations.map((location) => (
                      <TableRow key={location.id} data-testid={`row-location-${location.id}`}>
                        <TableCell className="font-medium">{location.name}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {location.address || "-"}
                        </TableCell>
                        <TableCell className="text-center">{location.radius}m</TableCell>
                        {isAdmin && (
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleOpenHoursDialog(location)}
                              title="Configure operating hours"
                              data-testid={`button-hours-location-${location.id}`}
                            >
                              <Clock className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEditLocation(location)}
                              data-testid={`button-edit-location-${location.id}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => deleteLocationMutation.mutate(location.id)}
                              data-testid={`button-delete-location-${location.id}`}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Location Map</CardTitle>
              <CardDescription>Overview of all work locations</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-96 rounded-md overflow-hidden border">
                <MapContainer
                  center={mapCenter}
                  zoom={13}
                  style={{ height: "100%", width: "100%" }}
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <MapCenterController center={mapCenter} />
                  {locations?.map((location) => (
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
        </div>

        <Dialog open={hoursDialogOpen} onOpenChange={setHoursDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Operating Hours - {hoursLocation?.name}</DialogTitle>
              <DialogDescription>
                Set the days and hours when this location is open for work
              </DialogDescription>
            </DialogHeader>
            <WeeklyScheduleEditor
              schedule={operatingHours}
              onChange={setOperatingHours}
              openLabel="Open"
              closedLabel="Closed"
              startTimeLabel="Opens"
              endTimeLabel="Closes"
            />
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setHoursDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveOperatingHours}
                disabled={saveOperatingHoursMutation.isPending}
                data-testid="button-save-hours"
              >
                {saveOperatingHoursMutation.isPending ? (
                  <LoadingSpinner className="h-4 w-4 mr-2" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Save Hours
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
