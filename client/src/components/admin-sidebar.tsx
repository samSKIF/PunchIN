import { useLocation, Link } from "wouter";
import { 
  Clock, 
  LayoutDashboard, 
  Users, 
  CalendarDays, 
  BarChart3, 
  Settings, 
  ChevronDown,
  CalendarCheck,
  UserCog,
  Tag,
  LogOut,
  Link2,
  Check,
  CheckCircle,
  ClipboardList
} from "lucide-react";
import { useState } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { ThemeToggle } from "@/components/theme-toggle";

export function AdminSidebar() {
  const [location, setLocation] = useLocation();
  const { user, tenant, logout } = useAuth();
  const [scheduleOpen, setScheduleOpen] = useState(
    location.includes("/scheduler") || 
    location.includes("/availability") || 
    location.includes("/skill-roles") ||
    location.includes("/shift-settings")
  );
  const [reportsOpen, setReportsOpen] = useState(
    location.includes("/reports")
  );
  const [copiedLoginUrl, setCopiedLoginUrl] = useState(false);

  const isAdmin = user?.role === "tenant_admin";
  
  const employeeLoginUrl = tenant?.companyCode 
    ? `${window.location.origin}/login/${tenant.companyCode}`
    : null;

  const handleLogout = () => {
    logout();
    setLocation("/");
  };

  const handleCopyLoginUrl = async () => {
    if (employeeLoginUrl) {
      await navigator.clipboard.writeText(employeeLoginUrl);
      setCopiedLoginUrl(true);
      setTimeout(() => setCopiedLoginUrl(false), 2000);
    }
  };

  const isActive = (path: string) => location === path;
  const isScheduleActive = location.includes("/scheduler") || 
                           location.includes("/availability") || 
                           location.includes("/skill-roles") ||
                           location.includes("/shift-settings");
  const isReportsActive = location.includes("/reports");

  return (
    <Sidebar>
      <SidebarHeader className="border-b px-4 py-3">
        <Link href="/admin" className="flex items-center gap-2">
          <Clock className="h-6 w-6 text-primary" />
          <span className="text-xl font-bold">PunchPlex</span>
        </Link>
        {tenant && (
          <p className="text-xs text-muted-foreground mt-1">{tenant.name}</p>
        )}
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton 
                  asChild 
                  isActive={isActive("/admin")}
                  data-testid="nav-dashboard"
                >
                  <Link href="/admin">
                    <LayoutDashboard className="h-4 w-4" />
                    <span>Dashboard</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton 
                  asChild 
                  isActive={isActive("/admin/team")}
                  data-testid="nav-team"
                >
                  <Link href="/admin/team">
                    <Users className="h-4 w-4" />
                    <span>Team</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <Collapsible 
                open={scheduleOpen} 
                onOpenChange={setScheduleOpen}
                className="group/collapsible"
              >
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton 
                      isActive={isScheduleActive}
                      data-testid="nav-schedule-group"
                    >
                      <CalendarDays className="h-4 w-4" />
                      <span>Schedule</span>
                      <ChevronDown className="ml-auto h-4 w-4 transition-transform group-data-[state=open]/collapsible:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton 
                          asChild
                          isActive={isActive("/admin/scheduler")}
                          data-testid="nav-scheduler"
                        >
                          <Link href="/admin/scheduler">
                            <CalendarCheck className="h-4 w-4" />
                            <span>Schedule</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton 
                          asChild
                          isActive={isActive("/admin/availability")}
                          data-testid="nav-availability"
                        >
                          <Link href="/admin/availability">
                            <UserCog className="h-4 w-4" />
                            <span>Team Availability</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton 
                          asChild
                          isActive={isActive("/admin/skill-roles")}
                          data-testid="nav-skill-roles"
                        >
                          <Link href="/admin/skill-roles">
                            <Tag className="h-4 w-4" />
                            <span>Roles / Skills</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      {isAdmin && (
                        <SidebarMenuSubItem>
                          <SidebarMenuSubButton 
                            asChild
                            isActive={isActive("/admin/shift-settings")}
                            data-testid="nav-shift-settings"
                          >
                            <Link href="/admin/shift-settings">
                              <ClipboardList className="h-4 w-4" />
                              <span>Shift Settings</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      )}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              <Collapsible 
                open={reportsOpen} 
                onOpenChange={setReportsOpen}
                className="group/collapsible"
              >
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton 
                      isActive={isReportsActive}
                      data-testid="nav-reports-group"
                    >
                      <BarChart3 className="h-4 w-4" />
                      <span>Reports</span>
                      <ChevronDown className="ml-auto h-4 w-4 transition-transform group-data-[state=open]/collapsible:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton 
                          asChild
                          isActive={isActive("/admin/reports/scheduled-hours")}
                          data-testid="nav-report-scheduled-hours"
                        >
                          <Link href="/admin/reports/scheduled-hours">
                            <Clock className="h-4 w-4" />
                            <span>Scheduled vs Actual Hours</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton 
                          asChild
                          isActive={isActive("/admin/reports/clock-ins")}
                          data-testid="nav-report-clock-ins"
                        >
                          <Link href="/admin/reports/clock-ins">
                            <Users className="h-4 w-4" />
                            <span>Scheduled vs Actual Clock-Ins</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton 
                          asChild
                          isActive={isActive("/admin/reports/on-time")}
                          data-testid="nav-report-on-time"
                        >
                          <Link href="/admin/reports/on-time">
                            <CheckCircle className="h-4 w-4" />
                            <span>On-Time Arrival</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton 
                          asChild
                          isActive={isActive("/admin/reports/labor-skill")}
                          data-testid="nav-report-labor-skill"
                        >
                          <Link href="/admin/reports/labor-skill">
                            <Tag className="h-4 w-4" />
                            <span>Labor By Skill</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {isAdmin && (
                <SidebarMenuItem>
                  <SidebarMenuButton 
                    asChild 
                    isActive={isActive("/admin/settings")}
                    data-testid="nav-settings"
                  >
                    <Link href="/admin/settings">
                      <Settings className="h-4 w-4" />
                      <span>Settings</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t p-4">
        <div className="flex flex-col gap-3">
          {employeeLoginUrl && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyLoginUrl}
              className="w-full justify-start"
              data-testid="button-copy-login-url"
            >
              {copiedLoginUrl ? (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  Copied
                </>
              ) : (
                <>
                  <Link2 className="h-4 w-4 mr-2" />
                  Copy Employee Login Link
                </>
              )}
            </Button>
          )}
          
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1 min-w-0">
              {user && (
                <p className="text-sm font-medium truncate">{user.fullName}</p>
              )}
              <p className="text-xs text-muted-foreground capitalize">
                {user?.role?.replace("_", " ")}
              </p>
            </div>
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              data-testid="button-logout"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
