import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MapPin, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { AdminLayout } from "@/components/admin-layout";
import { LoadingSpinner } from "@/components/loading-spinner";
import { EmptyState } from "@/components/empty-state";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  LocationFormDialog,
  LocationOperatingHoursDialog,
  LocationTable,
  LocationMap,
} from "@/components/locations";
import type { Location, LocationFormData, DaySchedule } from "@/components/locations";

export default function LocationsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === "tenant_admin";
  
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [hoursDialogOpen, setHoursDialogOpen] = useState(false);
  const [hoursLocation, setHoursLocation] = useState<Location | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>([40.7128, -74.006]);

  const { data: locations, isLoading } = useQuery<Location[]>({
    queryKey: ["/api/locations"],
  });

  useEffect(() => {
    if (locations && locations.length > 0) {
      const avgLat = locations.reduce((sum, loc) => sum + loc.latitude, 0) / locations.length;
      const avgLng = locations.reduce((sum, loc) => sum + loc.longitude, 0) / locations.length;
      setMapCenter([avgLat, avgLng]);
    } else {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            setMapCenter([position.coords.latitude, position.coords.longitude]);
          },
          () => {}
        );
      }
    }
  }, [locations]);

  const createLocationMutation = useMutation({
    mutationFn: async (data: LocationFormData) => {
      const response = await apiRequest("POST", "/api/locations", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/locations"] });
      toast({ title: "Location created", description: "The new work location has been added." });
      handleCloseFormDialog();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create location. Please try again.", variant: "destructive" });
    },
  });

  const updateLocationMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: LocationFormData }) => {
      const response = await apiRequest("PATCH", `/api/locations/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/locations"] });
      toast({ title: "Location updated", description: "The location has been updated." });
      handleCloseFormDialog();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update location. Please try again.", variant: "destructive" });
    },
  });

  const deleteLocationMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/locations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/locations"] });
      toast({ title: "Location deleted", description: "The location has been removed." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete location. Please try again.", variant: "destructive" });
    },
  });

  const saveOperatingHoursMutation = useMutation({
    mutationFn: async ({ locationId, hours }: { locationId: string; hours: DaySchedule[] }) => {
      const response = await apiRequest("PUT", `/api/locations/${locationId}/operating-hours`, { hours });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/locations"] });
      toast({ title: "Operating hours saved", description: "The location's operating hours have been updated." });
      setHoursDialogOpen(false);
      setHoursLocation(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save operating hours. Please try again.", variant: "destructive" });
    },
  });

  const handleCloseFormDialog = () => {
    setIsFormDialogOpen(false);
    setEditingLocation(null);
  };

  const handleEditLocation = (location: Location) => {
    setEditingLocation(location);
    setIsFormDialogOpen(true);
  };

  const handleAddLocation = () => {
    setEditingLocation(null);
    setIsFormDialogOpen(true);
  };

  const handleFormSubmit = (data: LocationFormData) => {
    if (editingLocation) {
      updateLocationMutation.mutate({ id: editingLocation.id, data });
    } else {
      createLocationMutation.mutate(data);
    }
  };

  const handleOpenHoursDialog = (location: Location) => {
    setHoursLocation(location);
    setHoursDialogOpen(true);
  };

  const handleSaveOperatingHours = (locationId: string, hours: DaySchedule[]) => {
    saveOperatingHoursMutation.mutate({ locationId, hours });
  };

  return (
    <AdminLayout pageTitle="Work Locations">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
              <div>
                <CardTitle>Locations</CardTitle>
                <CardDescription>Manage work locations for employee check-in</CardDescription>
              </div>
              {isAdmin && (
                <Button onClick={handleAddLocation} data-testid="button-add-location">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Location
                </Button>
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
                <LocationTable
                  locations={locations}
                  isAdmin={isAdmin}
                  onEdit={handleEditLocation}
                  onDelete={(id) => deleteLocationMutation.mutate(id)}
                  onConfigureHours={handleOpenHoursDialog}
                />
              )}
            </CardContent>
          </Card>

          <LocationMap locations={locations || []} center={mapCenter} />
        </div>

        <LocationFormDialog
          open={isFormDialogOpen}
          onOpenChange={setIsFormDialogOpen}
          editingLocation={editingLocation}
          defaultCenter={mapCenter}
          onSubmit={handleFormSubmit}
          isPending={createLocationMutation.isPending || updateLocationMutation.isPending}
        />

        <LocationOperatingHoursDialog
          open={hoursDialogOpen}
          onOpenChange={setHoursDialogOpen}
          location={hoursLocation}
          onSave={handleSaveOperatingHours}
          isPending={saveOperatingHoursMutation.isPending}
        />
      </div>
    </AdminLayout>
  );
}
