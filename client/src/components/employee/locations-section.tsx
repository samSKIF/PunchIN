import { MapPin } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Location } from "@shared/schema";

interface LocationsSectionProps {
  locations: Location[] | undefined;
}

/**
 * Displays employee's assigned work locations in a card format.
 * Used on the employee profile page.
 */
export function LocationsSection({ locations }: LocationsSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <MapPin className="h-5 w-5" />
          Work Locations
        </CardTitle>
        <CardDescription>Assigned locations for scheduling</CardDescription>
      </CardHeader>
      <CardContent>
        {locations && locations.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {locations.map((location) => (
              <div
                key={location.id}
                className="flex items-center gap-3 p-3 rounded-md border bg-card"
                data-testid={`location-card-${location.id}`}
              >
                <div className="w-10 h-10 rounded-md flex items-center justify-center flex-shrink-0 bg-primary/10">
                  <MapPin className="h-5 w-5 text-primary" />
                </div>
                <span className="font-medium text-sm truncate">{location.name}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-6 text-muted-foreground">
            <MapPin className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="text-sm">No locations assigned</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
