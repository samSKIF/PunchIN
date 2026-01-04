import { useMutation } from "@tanstack/react-query";
import { addDays } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { ShiftFormData } from "@/components/scheduler/scheduler-utils";
import type { UseFormReturn } from "react-hook-form";

interface UseSchedulerMutationsParams {
  form: UseFormReturn<ShiftFormData>;
  selectedLocationId: string;
  currentWeekStart: Date;
  weekEnd: Date;
  setIsShiftModalOpen: (open: boolean) => void;
  setEditingShift: (shift: null) => void;
  setSelectedCell: (cell: null) => void;
}

/**
 * Hook that provides all scheduler-related mutations for CRUD operations on shifts.
 */
export function useSchedulerMutations({
  form,
  selectedLocationId,
  currentWeekStart,
  weekEnd,
  setIsShiftModalOpen,
  setEditingShift,
  setSelectedCell,
}: UseSchedulerMutationsParams) {
  const { toast } = useToast();

  const createShiftMutation = useMutation({
    mutationFn: async (data: ShiftFormData & { locationId: string; date: Date }) => {
      const startDateTime = new Date(data.date);
      const [startHours, startMinutes] = data.startTime.split(":").map(Number);
      startDateTime.setHours(startHours, startMinutes, 0, 0);

      const endDateTime = new Date(data.date);
      const [endHours, endMinutes] = data.endTime.split(":").map(Number);
      endDateTime.setHours(endHours, endMinutes, 0, 0);

      if (endDateTime <= startDateTime) {
        endDateTime.setDate(endDateTime.getDate() + 1);
      }

      const res = await apiRequest("POST", "/api/scheduler/shifts", {
        locationId: data.locationId,
        userId: data.userId === "__unassigned__" ? null : (data.userId || null),
        startTime: startDateTime.toISOString(),
        endTime: endDateTime.toISOString(),
        skillRoleId: data.skillRoleId === "__none__" ? null : (data.skillRoleId || null),
        notes: data.notes || null,
        timezoneOffset: new Date().getTimezoneOffset(),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduler"] });
      setIsShiftModalOpen(false);
      setSelectedCell(null);
      form.reset();
      toast({ title: "Shift created", description: "The shift has been added to the schedule." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create shift.", variant: "destructive" });
    },
  });

  const updateShiftMutation = useMutation({
    mutationFn: async ({ id, data, shiftDate }: { id: string; data: Partial<ShiftFormData>; shiftDate: Date }) => {
      const updatePayload: Record<string, unknown> = { ...data };

      if (data.startTime) {
        const startDateTime = new Date(shiftDate);
        const [startHours, startMinutes] = data.startTime.split(":").map(Number);
        startDateTime.setHours(startHours, startMinutes, 0, 0);
        updatePayload.startTime = startDateTime.toISOString();
      }

      if (data.endTime) {
        const endDateTime = new Date(shiftDate);
        const [endHours, endMinutes] = data.endTime.split(":").map(Number);
        endDateTime.setHours(endHours, endMinutes, 0, 0);

        if (data.startTime) {
          const [startHours] = data.startTime.split(":").map(Number);
          if (endHours < startHours) {
            endDateTime.setDate(endDateTime.getDate() + 1);
          }
        }
        updatePayload.endTime = endDateTime.toISOString();
      }

      if (data.userId !== undefined) {
        updatePayload.userId = data.userId === "__unassigned__" ? null : (data.userId || null);
      }
      if (data.skillRoleId !== undefined) {
        updatePayload.skillRoleId = data.skillRoleId === "__none__" ? null : (data.skillRoleId || null);
      }
      
      updatePayload.timezoneOffset = new Date().getTimezoneOffset();

      const res = await apiRequest("PATCH", `/api/scheduler/shifts/${id}`, updatePayload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduler"] });
      setIsShiftModalOpen(false);
      setEditingShift(null);
      form.reset();
      toast({ title: "Shift updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update shift.", variant: "destructive" });
    },
  });

  const deleteShiftMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/scheduler/shifts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduler"] });
      setIsShiftModalOpen(false);
      setEditingShift(null);
      toast({ title: "Shift deleted" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete shift.", variant: "destructive" });
    },
  });

  const publishMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/scheduler/${selectedLocationId}/publish`, {
        startDate: currentWeekStart.toISOString(),
        endDate: addDays(weekEnd, 1).toISOString(),
      });
      return res.json();
    },
    onSuccess: (data: { published: number }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduler"] });
      toast({ title: "Published", description: `${data.published} shift(s) published.` });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to publish schedules.", variant: "destructive" });
    },
  });

  const reassignShiftMutation = useMutation({
    mutationFn: async ({ shiftId, userId }: { shiftId: string; userId: string | null }) => {
      const res = await apiRequest("PATCH", `/api/scheduler/shifts/${shiftId}`, {
        userId: userId,
        timezoneOffset: new Date().getTimezoneOffset(),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduler"] });
      toast({ title: "Shift reassigned" });
    },
    onError: (error: Error) => {
      const message = error?.message || "Failed to reassign shift";
      toast({ title: "Cannot reassign shift", description: message, variant: "destructive" });
    },
  });

  return {
    createShiftMutation,
    updateShiftMutation,
    deleteShiftMutation,
    publishMutation,
    reassignShiftMutation,
  };
}
