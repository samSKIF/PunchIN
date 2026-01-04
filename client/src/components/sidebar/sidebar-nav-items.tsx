import { 
  Clock, LayoutDashboard, Users, CalendarDays, BarChart3, Settings,
  CalendarCheck, UserCog, Tag, CheckCircle, ClipboardList, MapPin, Users2
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  testId: string;
  adminOnly?: boolean;
}

export interface NavGroup {
  title: string;
  icon: LucideIcon;
  testId: string;
  matchPaths: string[];
  items: NavItem[];
}

export const mainNavItems: NavItem[] = [
  { title: "Dashboard", href: "/admin", icon: LayoutDashboard, testId: "nav-dashboard" },
  { title: "Team", href: "/admin/team", icon: Users, testId: "nav-team" },
  { title: "Locations", href: "/admin/locations", icon: MapPin, testId: "nav-locations", adminOnly: true },
];

export const scheduleGroup: NavGroup = {
  title: "Schedule",
  icon: CalendarDays,
  testId: "nav-schedule-group",
  matchPaths: ["/scheduler", "/availability", "/skill-roles", "/shift-settings", "/staffing-plan"],
  items: [
    { title: "Schedule", href: "/admin/scheduler", icon: CalendarCheck, testId: "nav-scheduler" },
    { title: "Team Availability", href: "/admin/availability", icon: UserCog, testId: "nav-availability" },
    { title: "Roles / Skills", href: "/admin/skill-roles", icon: Tag, testId: "nav-skill-roles" },
    { title: "Shift Settings", href: "/admin/shift-settings", icon: ClipboardList, testId: "nav-shift-settings", adminOnly: true },
    { title: "Staffing Plan", href: "/admin/staffing-plan", icon: Users2, testId: "nav-staffing-plan", adminOnly: true },
  ],
};

export const reportsGroup: NavGroup = {
  title: "Reports",
  icon: BarChart3,
  testId: "nav-reports-group",
  matchPaths: ["/reports"],
  items: [
    { title: "Scheduled vs Actual Hours", href: "/admin/reports/scheduled-hours", icon: Clock, testId: "nav-report-scheduled-hours" },
    { title: "Scheduled vs Actual Clock-Ins", href: "/admin/reports/clock-ins", icon: Users, testId: "nav-report-clock-ins" },
    { title: "On-Time Arrival", href: "/admin/reports/on-time", icon: CheckCircle, testId: "nav-report-on-time" },
    { title: "Labor By Skill", href: "/admin/reports/labor-skill", icon: Tag, testId: "nav-report-labor-skill" },
    { title: "Skills Distribution", href: "/admin/reports/skills-spread", icon: Users, testId: "nav-report-skills-spread" },
  ],
};

export const settingsItem: NavItem = { 
  title: "Settings", 
  href: "/admin/settings", 
  icon: Settings, 
  testId: "nav-settings",
  adminOnly: true 
};
