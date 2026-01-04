import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Home, User, Calendar } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { LoadingSpinner } from "@/components/loading-spinner";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { getDistance } from "geolib";
import { getDefaultSchedule } from "@/components/weekly-schedule-editor";
import {
  PunchMapSection,
  PunchActions,
  LocationStatusCard,
  UpcomingShiftsSection,
  PunchProfileTab,
  type NearbyLocation,
  type UpcomingShift,
} from "@/components/employee";
import type { TimeEntry, TimeEntryStatus, Location, SkillRole, EmployeeAvailability } from "@shared/schema";

interface CurrentStatus {
  status: TimeEntryStatus | "not_clocked_in";
  currentEntry: TimeEntry | null;
}

interface GpsState {
  latitude: number | null;
  longitude: number | null;
  error: string | null;
  loading: boolean;
}

type DayOfWeekType = "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";

export default function EmployeePunchPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<"home" | "schedule" | "profile">("home");
  const [gpsState, setGpsState] = useState<GpsState>({ latitude: null, longitude: null, error: null, loading: true });
  const [nearestLocation, setNearestLocation] = useState<NearbyLocation | null>(null);
  const [isWithinGeofence, setIsWithinGeofence] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [availability, setAvailability] = useState<Array<{ dayOfWeek: DayOfWeekType; isAvailable: boolean; startTime: string; endTime: string }>>([]);
  const [availabilityDirty, setAvailabilityDirty] = useState(false);

  const { data: currentStatus, isLoading: isLoadingStatus } = useQuery<CurrentStatus>({ queryKey: ["/api/time-entries/current"] });
  const { data: recentEntries, isLoading: isLoadingRecent } = useQuery<TimeEntry[]>({ queryKey: ["/api/time-entries/recent"] });
  const { data: locations, isLoading: isLoadingLocations } = useQuery<Location[]>({ queryKey: ["/api/locations"] });
  const { data: mySkillRoles } = useQuery<Array<{ skillRoleId: string; skillRole: SkillRole }>>({ queryKey: ["/api/my-skill-roles"] });
  const { data: upcomingShifts, isLoading: isLoadingShifts } = useQuery<UpcomingShift[]>({ queryKey: ["/api/my-shifts"] });
  const { data: activeShiftData, isLoading: isLoadingActiveShift } = useQuery<{ hasActiveShift: boolean; shift: any }>({
    queryKey: ["/api/my-active-shift", nearestLocation?.location?.id],
    enabled: !!nearestLocation?.location?.id && isWithinGeofence,
  });
  const { data: tenantSettings } = useQuery<{ availabilityEditPermission: string }>({ queryKey: ["/api/tenant/settings"] });
  const { data: myAvailabilityData } = useQuery<EmployeeAvailability[]>({
    queryKey: ["/api/my-availability"],
    queryFn: async () => {
      const response = await fetch("/api/my-availability", { credentials: "include" });
      if (!response.ok) return [];
      return response.json();
    },
  });

  useEffect(() => {
    if (myAvailabilityData && myAvailabilityData.length > 0) {
      setAvailability(myAvailabilityData.map(a => ({ dayOfWeek: a.dayOfWeek, isAvailable: a.isAvailable, startTime: a.startTime || "09:00", endTime: a.endTime || "17:00" })));
    } else {
      setAvailability(getDefaultSchedule().map(d => ({ dayOfWeek: d.dayOfWeek, isAvailable: d.isOpen, startTime: d.openTime || "09:00", endTime: d.closeTime || "17:00" })));
    }
    setAvailabilityDirty(false);
  }, [myAvailabilityData]);

  const saveAvailabilityMutation = useMutation({
    mutationFn: async (data: typeof availability) => (await apiRequest("PUT", "/api/my-availability", { availability: data })).json(),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/my-availability"] }); toast({ title: "Availability saved", description: "Your schedule has been updated." }); setAvailabilityDirty(false); },
    onError: () => { toast({ title: "Error", description: "Failed to save availability.", variant: "destructive" }); },
  });

  const handleAvailabilityChange = (newSchedule: any[]) => {
    setAvailability(newSchedule.map(d => ({ dayOfWeek: d.dayOfWeek as DayOfWeekType, isAvailable: d.isOpen ?? d.isAvailable ?? true, startTime: d.openTime ?? d.startTime ?? "09:00", endTime: d.closeTime ?? d.endTime ?? "17:00" })));
    setAvailabilityDirty(true);
  };

  useEffect(() => {
    if (!navigator.geolocation) { setGpsState(prev => ({ ...prev, error: "Geolocation is not supported by your browser", loading: false })); return; }
    const watchId = navigator.geolocation.watchPosition(
      (position) => setGpsState({ latitude: position.coords.latitude, longitude: position.coords.longitude, error: null, loading: false }),
      (error) => {
        let errorMessage = "Unable to get your location";
        if (error.code === error.PERMISSION_DENIED) errorMessage = "Location access denied. Please enable location services to clock in.";
        else if (error.code === error.POSITION_UNAVAILABLE) errorMessage = "Location information unavailable";
        else if (error.code === error.TIMEOUT) errorMessage = "Location request timed out";
        setGpsState(prev => ({ ...prev, error: errorMessage, loading: false }));
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  const locationsLoaded = !isLoadingLocations && locations !== undefined;
  const hasLocationsConfigured = locationsLoaded && locations.length > 0;

  useEffect(() => {
    if (!locationsLoaded) { setNearestLocation(null); setIsWithinGeofence(false); return; }
    if (locations.length === 0) { setNearestLocation(null); setIsWithinGeofence(true); return; }
    if (gpsState.latitude === null || gpsState.longitude === null) { setNearestLocation(null); setIsWithinGeofence(false); return; }
    let nearest: NearbyLocation | null = null; let withinAny = false;
    for (const loc of locations) {
      const distance = getDistance({ latitude: gpsState.latitude, longitude: gpsState.longitude }, { latitude: Number(loc.latitude), longitude: Number(loc.longitude) });
      if (!nearest || distance < nearest.distance) nearest = { location: loc, distance };
      if (distance <= loc.radius) { withinAny = true; nearest = { location: loc, distance }; }
    }
    setNearestLocation(nearest); setIsWithinGeofence(withinAny);
  }, [gpsState.latitude, gpsState.longitude, locations, locationsLoaded]);

  const punchMutation = useMutation({
    mutationFn: async (action: "clock_in" | "clock_out" | "start_break" | "end_break") => {
      const body: { latitude?: number; longitude?: number; locationId?: string } = {};
      if (action === "clock_in" && gpsState.latitude !== null && gpsState.longitude !== null && nearestLocation) {
        body.latitude = gpsState.latitude; body.longitude = gpsState.longitude; body.locationId = nearestLocation.location.id;
      }
      return (await apiRequest("POST", `/api/time-entries/${action}`, body)).json();
    },
    onSuccess: (_, action) => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries/current"] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries/recent"] });
      const messages = { clock_in: "You have clocked in successfully.", clock_out: "You have clocked out. See you next time!", start_break: "Break started. Enjoy your break!", end_break: "Welcome back from your break!" };
      toast({ title: "Success", description: messages[action] });
    },
    onError: (error: any) => { toast({ title: "Error", description: error?.message || "Failed to record time. Please try again.", variant: "destructive" }); },
  });

  const handleLogout = () => { logout(); setLocation("/"); };
  const getInitials = (name: string) => name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

  useEffect(() => { const interval = setInterval(() => setCurrentTime(new Date()), 1000); return () => clearInterval(interval); }, []);

  const formatCurrentTime = () => {
    const hours = currentTime.getHours(); const minutes = currentTime.getMinutes(); const ampm = hours >= 12 ? "PM" : "AM";
    return { time: `${(hours % 12 || 12).toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`, ampm };
  };

  const status = currentStatus?.status || "not_clocked_in";
  const isLoading = isLoadingStatus || isLoadingRecent;
  const timeDisplay = formatCurrentTime();
  const canEditAvailability = tenantSettings?.availabilityEditPermission === "admin_manager_employee";

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="bg-background border-b">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Avatar className="h-8 w-8">
              <AvatarImage src={user?.profilePictureUrl || undefined} />
              <AvatarFallback className="text-xs bg-primary/10 text-primary">{user?.fullName ? getInitials(user.fullName) : "?"}</AvatarFallback>
            </Avatar>
            <span className="text-sm font-medium hidden sm:inline">{user?.fullName}</span>
          </div>
          <h1 className="text-sm font-semibold text-center" data-testid="text-header-status">{status === "not_clocked_in" ? "Clock In" : status === "clocked_in" ? "Working" : "On Break"}</h1>
          <div className="flex justify-end"><ThemeToggle /></div>
        </div>
      </header>

      <main className="flex-1 max-w-md mx-auto w-full flex flex-col">
        {isLoading ? (
          <div className="flex-1 flex items-center justify-center"><LoadingSpinner /></div>
        ) : activeTab === "home" ? (
          <div className="flex-1 flex flex-col">
            <div className="text-center py-6 border-b bg-card">
              <p className="text-6xl font-bold tracking-tight" data-testid="text-current-time">{timeDisplay.time}<span className="text-2xl ml-1 font-normal text-muted-foreground">{timeDisplay.ampm}</span></p>
            </div>
            <div className="flex-1 flex flex-col items-center justify-center py-8 px-4 bg-card">
              <PunchActions
                status={status}
                isPending={punchMutation.isPending}
                isLoadingLocations={isLoadingLocations}
                isWithinGeofence={isWithinGeofence}
                hasLocationsConfigured={hasLocationsConfigured}
                isLoadingActiveShift={isLoadingActiveShift}
                hasActiveShift={activeShiftData?.hasActiveShift || false}
                onClockIn={() => punchMutation.mutate("clock_in")}
                onClockOut={() => punchMutation.mutate("clock_out")}
                onStartBreak={() => punchMutation.mutate("start_break")}
                onEndBreak={() => punchMutation.mutate("end_break")}
              />
            </div>
            <LocationStatusCard
              isLoadingLocations={isLoadingLocations}
              gpsLoading={gpsState.loading}
              gpsError={gpsState.error}
              hasLocationsConfigured={hasLocationsConfigured}
              isWithinGeofence={isWithinGeofence}
              nearestLocation={nearestLocation}
              isLoadingActiveShift={isLoadingActiveShift}
              hasActiveShift={activeShiftData?.hasActiveShift || false}
            />
            {gpsState.latitude !== null && gpsState.longitude !== null && (
              <PunchMapSection latitude={gpsState.latitude} longitude={gpsState.longitude} nearestLocation={nearestLocation} isWithinGeofence={isWithinGeofence} />
            )}
          </div>
        ) : activeTab === "schedule" ? (
          <UpcomingShiftsSection upcomingShifts={upcomingShifts} isLoading={isLoadingShifts} />
        ) : (
          <PunchProfileTab
            mySkillRoles={mySkillRoles}
            handleLogout={handleLogout}
            user={user}
            availability={availability}
            canEditAvailability={canEditAvailability}
            availabilityDirty={availabilityDirty}
            saveAvailabilityMutation={saveAvailabilityMutation}
            handleAvailabilityChange={handleAvailabilityChange}
          />
        )}
      </main>

      <nav className="sticky bottom-0 bg-background border-t z-50">
        <div className="max-w-md mx-auto flex">
          <button onClick={() => setActiveTab("home")} className={`flex-1 py-4 flex flex-col items-center gap-1 transition-colors ${activeTab === "home" ? "text-primary" : "text-muted-foreground"}`} data-testid="nav-home"><Home className="h-6 w-6" /></button>
          <button onClick={() => setActiveTab("schedule")} className={`flex-1 py-4 flex flex-col items-center gap-1 transition-colors ${activeTab === "schedule" ? "text-primary" : "text-muted-foreground"}`} data-testid="nav-schedule"><Calendar className="h-6 w-6" /></button>
          <button onClick={() => setActiveTab("profile")} className={`flex-1 py-4 flex flex-col items-center gap-1 transition-colors ${activeTab === "profile" ? "text-primary" : "text-muted-foreground"}`} data-testid="nav-profile"><User className="h-6 w-6" /></button>
        </div>
      </nav>
    </div>
  );
}
