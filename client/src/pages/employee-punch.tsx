import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Clock, LogOut, Coffee, Square, ArrowRight, MapPin, AlertCircle, Loader2, Home, User, Check, Tag, CalendarClock, Save, Fingerprint, Trash2, Shield, Calendar } from "lucide-react";
import { startRegistration } from "@simplewebauthn/browser";
import { MapContainer, TileLayer, Marker, Circle, useMap } from "react-leaflet";
import { Icon, LatLngBounds } from "leaflet";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { TimeStatusBadge } from "@/components/status-badge";
import { LoadingSpinner } from "@/components/loading-spinner";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { getDistance } from "geolib";
import "leaflet/dist/leaflet.css";
import type { TimeEntry, TimeEntryStatus, Location, SkillRole, EmployeeAvailability, DayOfWeek, Schedule } from "@shared/schema";
import { format, isToday, isTomorrow, isThisWeek } from "date-fns";

interface UpcomingShift extends Schedule {
  location: Location | null;
  skillRole: SkillRole | null;
}
import { WeeklyScheduleEditor, getDefaultSchedule } from "@/components/weekly-schedule-editor";

const employeeIcon = new Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const workLocationIcon = new Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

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

interface NearbyLocation {
  location: Location;
  distance: number;
}

function MapBoundsHandler({ 
  employeeLat, 
  employeeLng, 
  locationLat, 
  locationLng 
}: { 
  employeeLat: number; 
  employeeLng: number; 
  locationLat?: number | null; 
  locationLng?: number | null;
}) {
  const map = useMap();
  
  useEffect(() => {
    if (locationLat !== null && locationLat !== undefined && locationLng !== null && locationLng !== undefined) {
      const bounds = new LatLngBounds(
        [Math.min(employeeLat, locationLat) - 0.002, Math.min(employeeLng, locationLng) - 0.002],
        [Math.max(employeeLat, locationLat) + 0.002, Math.max(employeeLng, locationLng) + 0.002]
      );
      map.fitBounds(bounds, { padding: [30, 30] });
    } else {
      map.setView([employeeLat, employeeLng], 16);
    }
  }, [map, employeeLat, employeeLng, locationLat, locationLng]);
  
  return null;
}

export default function EmployeePunchPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<"home" | "schedule" | "profile">("home");
  
  const [gpsState, setGpsState] = useState<GpsState>({
    latitude: null,
    longitude: null,
    error: null,
    loading: true,
  });
  const [nearestLocation, setNearestLocation] = useState<NearbyLocation | null>(null);
  const [isWithinGeofence, setIsWithinGeofence] = useState(false);

  const { data: currentStatus, isLoading: isLoadingStatus } = useQuery<CurrentStatus>({
    queryKey: ["/api/time-entries/current"],
  });

  const { data: recentEntries, isLoading: isLoadingRecent } = useQuery<TimeEntry[]>({
    queryKey: ["/api/time-entries/recent"],
  });

  const { data: locations, isLoading: isLoadingLocations } = useQuery<Location[]>({
    queryKey: ["/api/locations"],
  });

  const { data: mySkillRoles } = useQuery<Array<{ skillRoleId: string; skillRole: SkillRole }>>({
    queryKey: ["/api/my-skill-roles"],
  });

  const { data: upcomingShifts, isLoading: isLoadingShifts } = useQuery<UpcomingShift[]>({
    queryKey: ["/api/my-shifts"],
  });

  const { data: activeShiftData, isLoading: isLoadingActiveShift } = useQuery<{ hasActiveShift: boolean; shift: any }>({
    queryKey: ["/api/my-active-shift", nearestLocation?.location?.id],
    enabled: !!nearestLocation?.location?.id && isWithinGeofence,
  });

  const { data: tenantSettings } = useQuery<{ availabilityEditPermission: string }>({
    queryKey: ["/api/tenant/settings"],
  });

  const { data: myAvailabilityData } = useQuery<EmployeeAvailability[]>({
    queryKey: ["/api/my-availability"],
    queryFn: async () => {
      const response = await fetch("/api/my-availability", { credentials: "include" });
      if (!response.ok) return [];
      return response.json();
    },
  });

  type DayOfWeekType = "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";
  const [availability, setAvailability] = useState<Array<{ dayOfWeek: DayOfWeekType; isAvailable: boolean; startTime: string; endTime: string }>>([]);
  const [availabilityDirty, setAvailabilityDirty] = useState(false);

  useEffect(() => {
    if (myAvailabilityData && myAvailabilityData.length > 0) {
      setAvailability(myAvailabilityData.map(a => ({
        dayOfWeek: a.dayOfWeek,
        isAvailable: a.isAvailable,
        startTime: a.startTime || "09:00",
        endTime: a.endTime || "17:00",
      })));
    } else {
      setAvailability(getDefaultSchedule().map(d => ({
        dayOfWeek: d.dayOfWeek,
        isAvailable: d.isOpen,
        startTime: d.openTime || "09:00",
        endTime: d.closeTime || "17:00",
      })));
    }
    setAvailabilityDirty(false);
  }, [myAvailabilityData]);

  const saveAvailabilityMutation = useMutation({
    mutationFn: async (data: typeof availability) => {
      const response = await apiRequest("PUT", "/api/my-availability", { 
        availability: data 
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/my-availability"] });
      toast({
        title: "Availability saved",
        description: "Your schedule has been updated.",
      });
      setAvailabilityDirty(false);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save availability.",
        variant: "destructive",
      });
    },
  });

  const handleAvailabilityChange = (newSchedule: any[]) => {
    setAvailability(newSchedule.map(d => ({
      dayOfWeek: d.dayOfWeek as DayOfWeekType,
      isAvailable: d.isOpen ?? d.isAvailable ?? true,
      startTime: d.openTime ?? d.startTime ?? "09:00",
      endTime: d.closeTime ?? d.endTime ?? "17:00",
    })));
    setAvailabilityDirty(true);
  };

  const canEditAvailability = tenantSettings?.availabilityEditPermission === "admin_manager_employee";

  useEffect(() => {
    if (!navigator.geolocation) {
      setGpsState(prev => ({ ...prev, error: "Geolocation is not supported by your browser", loading: false }));
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setGpsState({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          error: null,
          loading: false,
        });
      },
      (error) => {
        let errorMessage = "Unable to get your location";
        if (error.code === error.PERMISSION_DENIED) {
          errorMessage = "Location access denied. Please enable location services to clock in.";
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          errorMessage = "Location information unavailable";
        } else if (error.code === error.TIMEOUT) {
          errorMessage = "Location request timed out";
        }
        setGpsState(prev => ({ ...prev, error: errorMessage, loading: false }));
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  const locationsLoaded = !isLoadingLocations && locations !== undefined;
  const hasLocationsConfigured = locationsLoaded && locations.length > 0;

  useEffect(() => {
    if (!locationsLoaded) {
      setNearestLocation(null);
      setIsWithinGeofence(false);
      return;
    }

    if (locations.length === 0) {
      setNearestLocation(null);
      setIsWithinGeofence(true);
      return;
    }

    if (gpsState.latitude === null || gpsState.longitude === null) {
      setNearestLocation(null);
      setIsWithinGeofence(false);
      return;
    }

    let nearest: NearbyLocation | null = null;
    let withinAny = false;

    for (const loc of locations!) {
      const distance = getDistance(
        { latitude: gpsState.latitude, longitude: gpsState.longitude },
        { latitude: Number(loc.latitude), longitude: Number(loc.longitude) }
      );

      if (!nearest || distance < nearest.distance) {
        nearest = { location: loc, distance };
      }

      if (distance <= loc.radius) {
        withinAny = true;
        nearest = { location: loc, distance };
      }
    }

    setNearestLocation(nearest);
    setIsWithinGeofence(withinAny);
  }, [gpsState.latitude, gpsState.longitude, locations, locationsLoaded]);

  const punchMutation = useMutation({
    mutationFn: async (action: "clock_in" | "clock_out" | "start_break" | "end_break") => {
      const body: { latitude?: number; longitude?: number; locationId?: string } = {};
      if (action === "clock_in" && gpsState.latitude !== null && gpsState.longitude !== null && nearestLocation) {
        body.latitude = gpsState.latitude;
        body.longitude = gpsState.longitude;
        body.locationId = nearestLocation.location.id;
      }
      const response = await apiRequest("POST", `/api/time-entries/${action}`, body);
      return response.json();
    },
    onSuccess: (_, action) => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries/current"] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries/recent"] });
      const messages = {
        clock_in: "You have clocked in successfully.",
        clock_out: "You have clocked out. See you next time!",
        start_break: "Break started. Enjoy your break!",
        end_break: "Welcome back from your break!",
      };
      toast({
        title: "Success",
        description: messages[action],
      });
    },
    onError: (error: any) => {
      let message = "Failed to record time. Please try again.";
      if (error?.message) {
        message = error.message;
      }
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    },
  });

  const handleLogout = () => {
    logout();
    setLocation("/");
  };

  const formatTime = (date: Date | string | null) => {
    if (!date) return "-";
    return new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (date: Date | string) => {
    return new Date(date).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  };

  const calculateDuration = (start: Date | string, end: Date | string | null) => {
    if (!end) return "In progress";
    const ms = new Date(end).getTime() - new Date(start).getTime();
    const hours = Math.floor(ms / (1000 * 60 * 60));
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const formatCurrentTime = () => {
    const hours = currentTime.getHours();
    const minutes = currentTime.getMinutes();
    const ampm = hours >= 12 ? "PM" : "AM";
    const displayHours = hours % 12 || 12;
    const displayMinutes = minutes.toString().padStart(2, "0");
    return { time: `${displayHours.toString().padStart(2, "0")}:${displayMinutes}`, ampm };
  };

  const status = currentStatus?.status || "not_clocked_in";
  const isLoading = isLoadingStatus || isLoadingRecent;
  const isPending = punchMutation.isPending;

  const getStatusText = () => {
    if (status === "clocked_in") return "Clocked In";
    if (status === "on_break") return "On Break";
    if (isWithinGeofence) return "On Time";
    return "Out of Range";
  };

  const timeDisplay = formatCurrentTime();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="bg-background border-b">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Avatar className="h-8 w-8">
              <AvatarImage src={user?.profilePictureUrl || undefined} />
              <AvatarFallback className="text-xs bg-primary/10 text-primary">
                {user?.fullName ? getInitials(user.fullName) : "?"}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm font-medium hidden sm:inline">{user?.fullName}</span>
          </div>
          <h1 className="text-sm font-semibold text-center" data-testid="text-header-status">
            {status === "not_clocked_in" ? "Clock In" : status === "clocked_in" ? "Working" : "On Break"}
          </h1>
          <div className="flex justify-end">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-md mx-auto w-full flex flex-col">
        {isLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <LoadingSpinner />
          </div>
        ) : activeTab === "home" ? (
          <div className="flex-1 flex flex-col">
            <div className="text-center py-6 border-b bg-card">
              <p className="text-6xl font-bold tracking-tight" data-testid="text-current-time">
                {timeDisplay.time}
                <span className="text-2xl ml-1 font-normal text-muted-foreground">{timeDisplay.ampm}</span>
              </p>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center py-8 px-4 bg-card">
              {status === "not_clocked_in" && (
                <>
                  <button
                    onClick={() => punchMutation.mutate("clock_in")}
                    disabled={isPending || isLoadingLocations || !isWithinGeofence || (hasLocationsConfigured && (isLoadingActiveShift || !activeShiftData?.hasActiveShift))}
                    className="relative w-48 h-48 rounded-full bg-primary flex flex-col items-center justify-center text-primary-foreground shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-transform active:scale-95"
                    data-testid="button-clock-in"
                  >
                    <div className="absolute inset-0 rounded-full border-8 border-primary/30" />
                    <svg className="w-12 h-12 mb-2" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M9 11.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm6 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8 0-.29.02-.58.05-.86 2.36-1.05 4.23-2.98 5.21-5.37C11.07 8.33 14.05 10 17.42 10c.78 0 1.53-.09 2.25-.26.21.71.33 1.47.33 2.26 0 4.41-3.59 8-8 8z"/>
                    </svg>
                    <span className="text-xl font-bold">Tap to</span>
                    <span className="text-xl font-bold">Clock In</span>
                  </button>
                  {hasLocationsConfigured && isWithinGeofence && !isLoadingActiveShift && !activeShiftData?.hasActiveShift && (
                    <p className="mt-4 text-sm text-muted-foreground text-center px-4" data-testid="text-no-scheduled-shift">
                      You are not scheduled to work at this location right now
                    </p>
                  )}
                </>
              )}

              {status === "clocked_in" && (
                <div className="flex flex-col gap-4 w-full max-w-xs">
                  <Button
                    variant="outline"
                    className="w-full h-16 text-lg font-semibold"
                    onClick={() => punchMutation.mutate("start_break")}
                    disabled={isPending}
                    data-testid="button-start-break"
                  >
                    <Coffee className="h-6 w-6 mr-2" />
                    {isPending ? "Starting..." : "Start Break"}
                  </Button>
                  <button
                    onClick={() => punchMutation.mutate("clock_out")}
                    disabled={isPending}
                    className="relative w-48 h-48 mx-auto rounded-full bg-destructive flex flex-col items-center justify-center text-destructive-foreground shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-transform active:scale-95"
                    data-testid="button-clock-out"
                  >
                    <div className="absolute inset-0 rounded-full border-8 border-destructive/30" />
                    <Square className="w-12 h-12 mb-2" />
                    <span className="text-xl font-bold">Tap to</span>
                    <span className="text-xl font-bold">Clock Out</span>
                  </button>
                </div>
              )}

              {status === "on_break" && (
                <button
                  onClick={() => punchMutation.mutate("end_break")}
                  disabled={isPending}
                  className="relative w-48 h-48 rounded-full bg-amber-500 flex flex-col items-center justify-center text-white shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-transform active:scale-95"
                  data-testid="button-end-break"
                >
                  <div className="absolute inset-0 rounded-full border-8 border-amber-400/50" />
                  <ArrowRight className="w-12 h-12 mb-2" />
                  <span className="text-xl font-bold">Tap to</span>
                  <span className="text-xl font-bold">End Break</span>
                </button>
              )}
            </div>

            <Card className="mx-4 mb-4 rounded-xl">
              <CardContent className="py-4">
                {isLoadingLocations || gpsState.loading ? (
                  <div className="flex items-center gap-3">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    <div>
                      <p className="font-medium">Checking location...</p>
                      <p className="text-sm text-muted-foreground">
                        {isLoadingLocations ? "Loading work locations" : "Getting your GPS position"}
                      </p>
                    </div>
                  </div>
                ) : gpsState.error ? (
                  <div className="flex items-center gap-3">
                    <AlertCircle className="h-6 w-6 text-destructive" />
                    <div>
                      <p className="font-medium text-destructive">Location Error</p>
                      <p className="text-sm text-muted-foreground">{gpsState.error}</p>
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
                    ) : activeShiftData?.hasActiveShift ? (
                      <Check className="h-6 w-6 text-green-600" />
                    ) : (
                      <CalendarClock className="h-6 w-6 text-amber-500" />
                    )}
                    <div>
                      <p className="font-medium">
                        <span className="font-semibold">Status:</span> {isLoadingActiveShift ? "Checking schedule..." : activeShiftData?.hasActiveShift ? "Scheduled" : "Not Scheduled"}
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

            {gpsState.latitude !== null && gpsState.longitude !== null && (
              <div className="mx-4 mb-4 rounded-xl overflow-hidden border" style={{ height: "200px" }}>
                <MapContainer
                  center={[gpsState.latitude, gpsState.longitude]}
                  zoom={16}
                  style={{ height: "100%", width: "100%" }}
                  zoomControl={false}
                  attributionControl={false}
                >
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  
                  <MapBoundsHandler
                    employeeLat={gpsState.latitude}
                    employeeLng={gpsState.longitude}
                    locationLat={nearestLocation?.location.latitude}
                    locationLng={nearestLocation?.location.longitude}
                  />

                  <Marker 
                    position={[gpsState.latitude, gpsState.longitude]} 
                    icon={employeeIcon}
                  />

                  {nearestLocation && (
                    <>
                      <Circle
                        center={[nearestLocation.location.latitude, nearestLocation.location.longitude]}
                        radius={nearestLocation.location.radius}
                        pathOptions={{
                          color: isWithinGeofence ? "#22c55e" : "#ef4444",
                          fillColor: isWithinGeofence ? "#22c55e" : "#ef4444",
                          fillOpacity: 0.2,
                          weight: 2,
                        }}
                      />
                      <Marker
                        position={[nearestLocation.location.latitude, nearestLocation.location.longitude]}
                        icon={workLocationIcon}
                      />
                    </>
                  )}
                </MapContainer>
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-background/90 backdrop-blur-sm px-3 py-1 rounded-full text-sm font-medium z-[500]" style={{ position: "relative", marginTop: "-40px" }}>
                  {isWithinGeofence ? (
                    <span className="text-green-600">You are in range.</span>
                  ) : nearestLocation ? (
                    <span className="text-destructive">{nearestLocation.distance}m away</span>
                  ) : (
                    <span className="text-muted-foreground">No work location set</span>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : activeTab === "schedule" ? (
          <ScheduleTab upcomingShifts={upcomingShifts} isLoading={isLoadingShifts} />
        ) : (
          <ProfileTab 
            mySkillRoles={mySkillRoles} 
            recentEntries={recentEntries} 
            handleLogout={handleLogout}
            user={user}
            tenantSettings={tenantSettings}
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
          <button
            onClick={() => setActiveTab("home")}
            className={`flex-1 py-4 flex flex-col items-center gap-1 transition-colors ${
              activeTab === "home" ? "text-primary" : "text-muted-foreground"
            }`}
            data-testid="nav-home"
          >
            <Home className="h-6 w-6" />
          </button>
          <button
            onClick={() => setActiveTab("schedule")}
            className={`flex-1 py-4 flex flex-col items-center gap-1 transition-colors ${
              activeTab === "schedule" ? "text-primary" : "text-muted-foreground"
            }`}
            data-testid="nav-schedule"
          >
            <Calendar className="h-6 w-6" />
          </button>
          <button
            onClick={() => setActiveTab("profile")}
            className={`flex-1 py-4 flex flex-col items-center gap-1 transition-colors ${
              activeTab === "profile" ? "text-primary" : "text-muted-foreground"
            }`}
            data-testid="nav-profile"
          >
            <User className="h-6 w-6" />
          </button>
        </div>
      </nav>
    </div>
  );
}

function ProfileTab({ 
  mySkillRoles, 
  recentEntries, 
  handleLogout,
  user,
  tenantSettings,
  availability,
  canEditAvailability,
  availabilityDirty,
  saveAvailabilityMutation,
  handleAvailabilityChange,
}: {
  mySkillRoles: Array<{ skillRoleId: string; skillRole: SkillRole }> | undefined;
  recentEntries: TimeEntry[] | undefined;
  handleLogout: () => void;
  user: any;
  tenantSettings: { availabilityEditPermission: string } | undefined;
  availability: Array<{ dayOfWeek: string; isAvailable: boolean; startTime: string | null; endTime: string | null }>;
  canEditAvailability: boolean;
  availabilityDirty: boolean;
  saveAvailabilityMutation: any;
  handleAvailabilityChange: (schedule: any) => void;
}) {
  const { toast } = useToast();
  const [isEnrolling, setIsEnrolling] = useState(false);
  
  const { data: biometricCredentials, refetch: refetchCredentials } = useQuery<Array<{
    id: string;
    deviceName: string;
    deviceType: string;
    lastUsedAt: string | null;
    createdAt: string;
  }>>({
    queryKey: ["/api/auth/webauthn/credentials"],
  });

  const deleteCredentialMutation = useMutation({
    mutationFn: async (credentialId: string) => {
      await apiRequest("DELETE", `/api/auth/webauthn/credentials/${credentialId}`);
    },
    onSuccess: () => {
      refetchCredentials();
      toast({
        title: "Removed",
        description: "Biometric credential removed successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to remove credential.",
        variant: "destructive",
      });
    },
  });

  const handleEnrollBiometric = async () => {
    setIsEnrolling(true);
    try {
      const beginResponse = await apiRequest("POST", "/api/auth/webauthn/register/begin", {});
      const options = await beginResponse.json();

      const credential = await startRegistration({ optionsJSON: options });

      const deviceName = detectDeviceName();
      // SECURITY: Use challengeToken from server for session binding
      await apiRequest("POST", "/api/auth/webauthn/register/finish", {
        credential,
        deviceName,
        challengeToken: options.challengeToken,
      });

      refetchCredentials();
      toast({
        title: "Success",
        description: "Biometric authentication enabled successfully.",
      });
    } catch (error: any) {
      console.error("Biometric enrollment error:", error);
      let message = "Failed to set up biometric authentication.";
      if (error.name === "NotAllowedError") {
        message = "Biometric enrollment was cancelled.";
      } else if (error.name === "SecurityError") {
        message = "Biometric authentication is not available on this device.";
      } else if (error.name === "InvalidStateError") {
        message = "This device is already registered.";
      }
      toast({
        title: "Enrollment failed",
        description: message,
        variant: "destructive",
      });
    }
    setIsEnrolling(false);
  };

  const detectDeviceName = () => {
    const ua = navigator.userAgent;
    if (/iPhone/.test(ua)) return "iPhone";
    if (/iPad/.test(ua)) return "iPad";
    if (/Macintosh/.test(ua)) return "Mac";
    if (/Android/.test(ua)) return "Android Device";
    if (/Windows/.test(ua)) return "Windows PC";
    return "Unknown Device";
  };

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

      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Security
        </h3>
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Fingerprint className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <p className="font-medium">Biometric Login</p>
                <p className="text-sm text-muted-foreground">
                  Use Face ID or Touch ID to sign in
                </p>
              </div>
            </div>

            {biometricCredentials && biometricCredentials.length > 0 ? (
              <div className="space-y-2 mb-4">
                {biometricCredentials.map((cred) => (
                  <div 
                    key={cred.id} 
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                    data-testid={`credential-${cred.id}`}
                  >
                    <div className="flex items-center gap-2">
                      <Fingerprint className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium">{cred.deviceName}</p>
                        <p className="text-xs text-muted-foreground">
                          Added {new Date(cred.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteCredentialMutation.mutate(cred.id)}
                      disabled={deleteCredentialMutation.isPending}
                      data-testid={`button-delete-credential-${cred.id}`}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground mb-4">
                No biometric credentials registered. Add one to sign in faster.
              </p>
            )}

            <Button
              variant="outline"
              className="w-full"
              onClick={handleEnrollBiometric}
              disabled={isEnrolling}
              data-testid="button-add-biometric"
            >
              {isEnrolling ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Fingerprint className="h-4 w-4 mr-2" />
              )}
              Add Biometric
            </Button>
          </CardContent>
        </Card>
      </div>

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
              
              {(() => {
                const maxHours = user?.maxWeeklyHours || 40;
                const totalHours = availability.reduce((total, day) => {
                  if (!day.isAvailable || !day.startTime || !day.endTime) return total;
                  const [startH, startM] = day.startTime.split(':').map(Number);
                  const [endH, endM] = day.endTime.split(':').map(Number);
                  const startMinutes = startH * 60 + startM;
                  let endMinutes = endH * 60 + endM;
                  // Handle overnight shift (e.g., 22:00 - 06:00)
                  if (endMinutes < startMinutes) {
                    endMinutes += 24 * 60;
                  }
                  const dayHours = (endMinutes - startMinutes) / 60;
                  return total + dayHours;
                }, 0);
                const isOverLimit = totalHours > maxHours;
                
                return (
                  <div className={`flex items-center justify-between p-3 mb-3 rounded-lg ${isOverLimit ? 'bg-destructive/10 border border-destructive/20' : 'bg-muted/50'}`} data-testid="hours-summary">
                    <span className="text-sm font-medium">Weekly Hours</span>
                    <span className={`font-mono font-semibold ${isOverLimit ? 'text-destructive' : ''}`} data-testid="text-hours-total">
                      {totalHours.toFixed(1)}h / {maxHours}h
                    </span>
                  </div>
                );
              })()}
              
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

function ScheduleTab({ 
  upcomingShifts, 
  isLoading 
}: { 
  upcomingShifts: UpcomingShift[] | undefined; 
  isLoading: boolean;
}) {
  const getShiftDayLabel = (date: Date): string => {
    if (isToday(date)) return "Today";
    if (isTomorrow(date)) return "Tomorrow";
    return format(date, "EEEE, MMM d");
  };

  const groupShiftsByDay = (shifts: UpcomingShift[]) => {
    const groups: { [key: string]: UpcomingShift[] } = {};
    shifts.forEach(shift => {
      const date = new Date(shift.startTime);
      const key = format(date, "yyyy-MM-dd");
      if (!groups[key]) groups[key] = [];
      groups[key].push(shift);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4">
      <div className="max-w-md mx-auto space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Upcoming Shifts
        </h2>

        {!upcomingShifts || upcomingShifts.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">No upcoming shifts scheduled</p>
              <p className="text-sm text-muted-foreground mt-1">Your schedule will appear here when shifts are assigned</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {groupShiftsByDay(upcomingShifts).map(([dateKey, shifts]) => {
              const shiftDate = new Date(shifts[0].startTime);
              return (
                <div key={dateKey}>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">
                    {getShiftDayLabel(shiftDate)}
                  </h3>
                  <div className="space-y-2">
                    {shifts.map(shift => (
                      <Card key={shift.id} className="overflow-hidden">
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <Clock className="h-4 w-4 text-muted-foreground" />
                                <span className="font-medium">
                                  {format(new Date(shift.startTime), "h:mm a")} - {format(new Date(shift.endTime), "h:mm a")}
                                </span>
                              </div>
                              {shift.location && (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                  <MapPin className="h-4 w-4" />
                                  <span>{shift.location.name}</span>
                                </div>
                              )}
                              {shift.skillRole && (
                                <div className="mt-2">
                                  <Badge 
                                    variant="secondary"
                                    style={shift.skillRole.color ? { 
                                      backgroundColor: shift.skillRole.color + "20",
                                      color: shift.skillRole.color,
                                      borderColor: shift.skillRole.color
                                    } : undefined}
                                  >
                                    {shift.skillRole.name}
                                  </Badge>
                                </div>
                              )}
                            </div>
                            <div className="text-right text-sm text-muted-foreground">
                              {(() => {
                                const start = new Date(shift.startTime);
                                const end = new Date(shift.endTime);
                                const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
                                return `${hours.toFixed(1)}h`;
                              })()}
                            </div>
                          </div>
                          {shift.notes && (
                            <p className="text-sm text-muted-foreground mt-2 border-t pt-2">
                              {shift.notes}
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function formatDate(dateString: string | null): string {
  if (!dateString) return "-";
  return new Date(dateString).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function formatTime(dateString: string | null): string {
  if (!dateString) return "-";
  return new Date(dateString).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function calculateDuration(start: string | null, end: string | null): string {
  if (!start || !end) return "-";
  const startDate = new Date(start);
  const endDate = new Date(end);
  const diffMs = endDate.getTime() - startDate.getTime();
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  return `${hours}h ${minutes}m`;
}
