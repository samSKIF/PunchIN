import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Clock, LogOut, Play, Square, Coffee, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { TimeStatusBadge } from "@/components/status-badge";
import { LoadingSpinner } from "@/components/loading-spinner";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { TimeEntry, TimeEntryStatus } from "@shared/schema";

interface CurrentStatus {
  status: TimeEntryStatus | "not_clocked_in";
  currentEntry: TimeEntry | null;
}

export default function EmployeePunchPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, logout } = useAuth();

  const { data: currentStatus, isLoading: isLoadingStatus } = useQuery<CurrentStatus>({
    queryKey: ["/api/time-entries/current"],
  });

  const { data: recentEntries, isLoading: isLoadingRecent } = useQuery<TimeEntry[]>({
    queryKey: ["/api/time-entries/recent"],
  });

  const punchMutation = useMutation({
    mutationFn: async (action: "clock_in" | "clock_out" | "start_break" | "end_break") => {
      const response = await apiRequest("POST", `/api/time-entries/${action}`);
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
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to record time. Please try again.",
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

  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const formatCurrentTime = () => {
    return currentTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  };

  const status = currentStatus?.status || "not_clocked_in";
  const isLoading = isLoadingStatus || isLoadingRecent;
  const isPending = punchMutation.isPending;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 bg-background border-b">
        <div className="max-w-md mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Clock className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">WorkPunch</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="icon" onClick={handleLogout} data-testid="button-logout">
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-md mx-auto w-full px-4 py-6">
        {isLoading ? (
          <LoadingSpinner className="py-12" />
        ) : (
          <>
            <div className="text-center mb-6">
              <p className="text-muted-foreground text-sm">Welcome back,</p>
              <h1 className="text-2xl font-bold" data-testid="text-employee-name">
                {user?.fullName}
              </h1>
            </div>

            <Card className="mb-6">
              <CardContent className="pt-6">
                <div className="text-center">
                  <p className="text-5xl font-mono font-bold mb-4" data-testid="text-current-time">
                    {formatCurrentTime()}
                  </p>
                  <p className="text-muted-foreground text-sm mb-4">
                    {new Date().toLocaleDateString([], { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
                  </p>
                  {status !== "not_clocked_in" && (
                    <div className="flex justify-center">
                      <TimeStatusBadge status={status as TimeEntryStatus} />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <div className="space-y-3 mb-8">
              {status === "not_clocked_in" && (
                <Button
                  className="w-full h-24 text-xl font-semibold rounded-2xl"
                  onClick={() => punchMutation.mutate("clock_in")}
                  disabled={isPending}
                  data-testid="button-clock-in"
                >
                  <Play className="h-8 w-8 mr-3" />
                  {isPending ? "Clocking In..." : "Clock In"}
                </Button>
              )}

              {status === "clocked_in" && (
                <>
                  <Button
                    variant="outline"
                    className="w-full h-16 text-lg font-semibold"
                    onClick={() => punchMutation.mutate("start_break")}
                    disabled={isPending}
                    data-testid="button-start-break"
                  >
                    <Coffee className="h-6 w-6 mr-2" />
                    {isPending ? "Starting Break..." : "Start Break"}
                  </Button>
                  <Button
                    variant="destructive"
                    className="w-full h-24 text-xl font-semibold rounded-2xl"
                    onClick={() => punchMutation.mutate("clock_out")}
                    disabled={isPending}
                    data-testid="button-clock-out"
                  >
                    <Square className="h-8 w-8 mr-3" />
                    {isPending ? "Clocking Out..." : "Clock Out"}
                  </Button>
                </>
              )}

              {status === "on_break" && (
                <Button
                  className="w-full h-24 text-xl font-semibold rounded-2xl"
                  onClick={() => punchMutation.mutate("end_break")}
                  disabled={isPending}
                  data-testid="button-end-break"
                >
                  <ArrowRight className="h-8 w-8 mr-3" />
                  {isPending ? "Ending Break..." : "End Break"}
                </Button>
              )}
            </div>

            {currentStatus?.currentEntry && (
              <Card className="mb-6">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Current Session</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="text-2xl font-mono font-bold" data-testid="text-clock-in-time">
                        {formatTime(currentStatus.currentEntry.clockInTime)}
                      </p>
                      <p className="text-sm text-muted-foreground">Clocked in</p>
                    </div>
                    <ArrowRight className="h-5 w-5 text-muted-foreground" />
                    <div className="text-right">
                      <p className="text-2xl font-mono font-bold">Now</p>
                      <p className="text-sm text-muted-foreground">In progress</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            <div>
              <h2 className="text-lg font-semibold mb-4">Recent Activity</h2>
              {recentEntries && recentEntries.length > 0 ? (
                <div className="space-y-3">
                  {recentEntries.slice(0, 5).map((entry) => (
                    <Card key={entry.id} data-testid={`card-entry-${entry.id}`}>
                      <CardContent className="py-4">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium">{formatDate(entry.clockInTime)}</p>
                            <p className="text-sm text-muted-foreground">
                              {formatTime(entry.clockInTime)} - {formatTime(entry.clockOutTime)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-mono font-semibold">
                              {calculateDuration(entry.clockInTime, entry.clockOutTime)}
                            </p>
                            <TimeStatusBadge status={entry.status as TimeEntryStatus} />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card>
                  <CardContent className="py-8 text-center">
                    <Clock className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-muted-foreground">No recent time entries</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
