import { Clock, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Location } from "./types";

interface LocationTableProps {
  locations: Location[];
  isAdmin: boolean;
  onEdit: (location: Location) => void;
  onDelete: (id: string) => void;
  onConfigureHours: (location: Location) => void;
}

export function LocationTable({
  locations,
  isAdmin,
  onEdit,
  onDelete,
  onConfigureHours,
}: LocationTableProps) {
  return (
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
                    onClick={() => onConfigureHours(location)}
                    title="Configure operating hours"
                    data-testid={`button-hours-location-${location.id}`}
                  >
                    <Clock className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onEdit(location)}
                    data-testid={`button-edit-location-${location.id}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onDelete(location.id)}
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
  );
}
