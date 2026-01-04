import { Tag, LogOut, CalendarClock, Save, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { WeeklyScheduleEditor } from "@/components/weekly-schedule-editor";
import { WebAuthnSection } from "./webauthn-section";
import type { SkillRole, DayOfWeek } from "@shared/schema";

interface AvailabilityItem {
  dayOfWeek: string;
  isAvailable: boolean;
  startTime: string | null;
  endTime: string | null;
}

interface PunchProfileTabProps {
  mySkillRoles: Array<{ skillRoleId: string; skillRole: SkillRole }> | undefined;
  handleLogout: () => void;
  user: { maxWeeklyHours?: number } | null;
  availability: AvailabilityItem[];
  canEditAvailability: boolean;
  availabilityDirty: boolean;
  saveAvailabilityMutation: { mutate: (data: any) => void; isPending: boolean };
  handleAvailabilityChange: (schedule: any) => void;
}

export function PunchProfileTab({
  mySkillRoles,
  handleLogout,
  user,
  availability,
  canEditAvailability,
  availabilityDirty,
  saveAvailabilityMutation,
  handleAvailabilityChange,
}: PunchProfileTabProps) {
  const maxHours = user?.maxWeeklyHours || 40;
  const totalHours = availability.reduce((total, day) => {
    if (!day.isAvailable || !day.startTime || !day.endTime) return total;
    const [startH, startM] = day.startTime.split(':').map(Number);
    const [endH, endM] = day.endTime.split(':').map(Number);
    const startMinutes = startH * 60 + startM;
    let endMinutes = endH * 60 + endM;
    if (endMinutes < startMinutes) {
      endMinutes += 24 * 60;
    }
    const dayHours = (endMinutes - startMinutes) / 60;
    return total + dayHours;
  }, 0);
  const isOverLimit = totalHours > maxHours;

  return (
    <div className="flex-1 p-4">
      {mySkillRoles && mySkillRoles.length > 0 && (
        <div className="mb-6">
          <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <Tag className="h-5 w-5" />
            My Skills
          </h3>
          <div className="flex flex-wrap gap-2">
            {mySkillRoles.map((role) => (
              <Badge
                key={role.skillRoleId}
                variant="secondary"
                className="inline-flex items-center gap-1.5 px-2.5 py-1"
                data-testid={`badge-my-skill-${role.skillRoleId}`}
              >
                <span 
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0" 
                  style={{ backgroundColor: role.skillRole.color || "#6366f1" }}
                />
                <span className="text-sm">{role.skillRole.name}</span>
              </Badge>
            ))}
          </div>
        </div>
      )}

      <WebAuthnSection />

      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            My Availability
          </h3>
          {canEditAvailability && availabilityDirty && (
            <Button
              size="sm"
              onClick={() => saveAvailabilityMutation.mutate(availability)}
              disabled={saveAvailabilityMutation.isPending}
              data-testid="button-save-my-availability"
            >
              {saveAvailabilityMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-1" />
              )}
              Save
            </Button>
          )}
        </div>
        
        <div className={`flex items-center justify-between p-3 mb-3 rounded-lg ${isOverLimit ? 'bg-destructive/10 border border-destructive/20' : 'bg-muted/50'}`} data-testid="hours-summary">
          <span className="text-sm font-medium">Weekly Hours</span>
          <span className={`font-mono font-semibold ${isOverLimit ? 'text-destructive' : ''}`} data-testid="text-hours-total">
            {totalHours.toFixed(1)}h / {maxHours}h
          </span>
        </div>
        
        <WeeklyScheduleEditor
          schedule={availability.map(a => ({
            dayOfWeek: a.dayOfWeek as DayOfWeek,
            isOpen: a.isAvailable,
            openTime: a.startTime,
            closeTime: a.endTime,
          }))}
          onChange={handleAvailabilityChange}
          disabled={!canEditAvailability}
          openLabel="Available"
          closedLabel="Off"
          startTimeLabel="From"
          endTimeLabel="To"
        />
        {!canEditAvailability && (
          <p className="text-xs text-muted-foreground mt-2">
            Contact your manager to change your availability.
          </p>
        )}
      </div>

      <Button 
        variant="outline" 
        className="w-full mt-6" 
        onClick={handleLogout}
        data-testid="button-logout"
      >
        <LogOut className="h-4 w-4 mr-2" />
        Sign Out
      </Button>
    </div>
  );
}
