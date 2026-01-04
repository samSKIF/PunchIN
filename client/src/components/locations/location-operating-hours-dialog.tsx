import { useState, useEffect } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { LoadingSpinner } from "@/components/loading-spinner";
import { WeeklyScheduleEditor, getDefaultSchedule } from "@/components/weekly-schedule-editor";
import type { Location, LocationOperatingHours, DaySchedule } from "./types";

interface LocationOperatingHoursDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  location: Location | null;
  onSave: (locationId: string, hours: DaySchedule[]) => void;
  isPending: boolean;
}

export function LocationOperatingHoursDialog({
  open,
  onOpenChange,
  location,
  onSave,
  isPending,
}: LocationOperatingHoursDialogProps) {
  const [operatingHours, setOperatingHours] = useState<DaySchedule[]>(getDefaultSchedule());

  useEffect(() => {
    if (open && location) {
      const fetchHours = async () => {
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
      };
      fetchHours();
    }
  }, [open, location]);

  const handleSave = () => {
    if (location) {
      onSave(location.id, operatingHours);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Operating Hours - {location?.name}</DialogTitle>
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
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={isPending}
            data-testid="button-save-hours"
          >
            {isPending ? (
              <LoadingSpinner className="h-4 w-4 mr-2" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Save Hours
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
