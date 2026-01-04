import { useQuery } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { FormDescription, FormLabel } from "@/components/ui/form";
import type { Location } from "@shared/schema";

interface LocationAssignmentsTabProps {
  selectedLocationIds: string[];
  onLocationChange: (locationIds: string[]) => void;
  required?: boolean;
  description?: string;
}

/**
 * Reusable tab component for selecting employee location assignments.
 * Fetches available locations and displays them as toggleable badges.
 */
export function LocationAssignmentsTab({
  selectedLocationIds,
  onLocationChange,
  required = false,
  description,
}: LocationAssignmentsTabProps) {
  const { data: locations } = useQuery<Location[]>({
    queryKey: ["/api/locations"],
  });

  const toggleLocation = (locationId: string) => {
    const isSelected = selectedLocationIds.includes(locationId);
    if (isSelected) {
      onLocationChange(selectedLocationIds.filter((id) => id !== locationId));
    } else {
      onLocationChange([...selectedLocationIds, locationId]);
    }
  };

  if (!locations || locations.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <MapPin className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p className="font-medium">No locations configured</p>
        <p className="text-sm">Create locations in Settings to assign them to employees</p>
      </div>
    );
  }

  return (
    <div>
      <FormLabel>Work Locations</FormLabel>
      <FormDescription>
        {description || (required
          ? "Select at least one location where this employee can work"
          : "Select which locations this employee can work at")}
      </FormDescription>
      <div className="flex flex-wrap gap-2 mt-3">
        {locations.map((location) => {
          const isSelected = selectedLocationIds.includes(location.id);
          return (
            <Badge
              key={location.id}
              variant={isSelected ? "default" : "outline"}
              className="cursor-pointer toggle-elevate"
              onClick={() => toggleLocation(location.id)}
              data-testid={`badge-location-${location.id}`}
            >
              <MapPin className="h-3 w-3 mr-1" />
              {location.name}
            </Badge>
          );
        })}
      </div>
      {required && selectedLocationIds.length === 0 && (
        <p className="text-sm text-destructive mt-2">
          At least one work location must be assigned
        </p>
      )}
    </div>
  );
}
