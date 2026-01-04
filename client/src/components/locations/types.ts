import type { Location, LocationOperatingHours, DayOfWeek } from "@shared/schema";

export interface DaySchedule {
  dayOfWeek: DayOfWeek;
  isOpen: boolean;
  openTime: string | null;
  closeTime: string | null;
}

export interface LocationFormData {
  name: string;
  address?: string;
  latitude: number;
  longitude: number;
  radius: number;
}

export interface SearchResult {
  lat: string;
  lon: string;
  display_name: string;
}

export type { Location, LocationOperatingHours };
