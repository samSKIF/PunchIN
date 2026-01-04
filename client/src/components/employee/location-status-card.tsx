import { Loader2, AlertCircle, Check, CalendarClock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { NearbyLocation } from "./punch-map-section";

interface LocationStatusCardProps {
  isLoadingLocations: boolean;
  gpsLoading: boolean;
  gpsError: string | null;
  hasLocationsConfigured: boolean;
  isWithinGeofence: boolean;
  nearestLocation: NearbyLocation | null;
  isLoadingActiveShift: boolean;
  hasActiveShift: boolean;
}

export function LocationStatusCard({
  isLoadingLocations,
  gpsLoading,
  gpsError,
  hasLocationsConfigured,
  isWithinGeofence,
  nearestLocation,
  isLoadingActiveShift,
  hasActiveShift,
}: LocationStatusCardProps) {
  return (
    <Card className="mx-4 mb-4 rounded-xl">
      <CardContent className="py-4">
        {isLoadingLocations || gpsLoading ? (
          <div className="flex items-center gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <div>
              <p className="font-medium">Checking location...</p>
              <p className="text-sm text-muted-foreground">
                {isLoadingLocations ? "Loading work locations" : "Getting your GPS position"}
              </p>
            </div>
          </div>
        ) : gpsError ? (
          <div className="flex items-center gap-3">
            <AlertCircle className="h-6 w-6 text-destructive" />
            <div>
              <p className="font-medium text-destructive">Location Error</p>
              <p className="text-sm text-muted-foreground">{gpsError}</p>
            </div>
          </div>
        ) : !hasLocationsConfigured ? (
          <div className="flex items-center gap-3">
            <Check className="h-6 w-6 text-green-600" />
            <div>
              <p className="font-medium">
                <span className="font-semibold">Status:</span> Ready
              </p>
              <p className="text-sm text-muted-foreground">No location restrictions</p>
            </div>
          </div>
        ) : isWithinGeofence && nearestLocation ? (
          <div className="flex items-center gap-3">
            {isLoadingActiveShift ? (
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            ) : hasActiveShift ? (
              <Check className="h-6 w-6 text-green-600" />
            ) : (
              <CalendarClock className="h-6 w-6 text-amber-500" />
            )}
            <div>
              <p className="font-medium">
                <span className="font-semibold">Status:</span> {isLoadingActiveShift ? "Checking schedule..." : hasActiveShift ? "Scheduled" : "Not Scheduled"}
              </p>
              <p className="text-sm text-muted-foreground">
                <span className="font-semibold">Location:</span> {nearestLocation.location.name}
              </p>
            </div>
          </div>
        ) : nearestLocation ? (
          <div className="flex items-center gap-3">
            <AlertCircle className="h-6 w-6 text-destructive" />
            <div>
              <p className="font-medium text-destructive">
                <span className="font-semibold">Status:</span> Out of Range
              </p>
              <p className="text-sm text-muted-foreground">
                {nearestLocation.distance}m from {nearestLocation.location.name}
              </p>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
