import { useLocation, Link } from "wouter";
import { Clock, LogOut, Link2, Check } from "lucide-react";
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
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { ThemeToggle } from "@/components/theme-toggle";
import { SidebarNavGroup } from "./sidebar/sidebar-nav-group";
import { mainNavItems, scheduleGroup, reportsGroup, settingsItem } from "./sidebar/sidebar-nav-items";

export function AdminSidebar() {
  const [location, setLocation] = useLocation();
  const { user, tenant, logout } = useAuth();
  
  const [scheduleOpen, setScheduleOpen] = useState(
    scheduleGroup.matchPaths.some(p => location.includes(p))
  );
  const [reportsOpen, setReportsOpen] = useState(
    reportsGroup.matchPaths.some(p => location.includes(p))
  );
  const [copiedLoginUrl, setCopiedLoginUrl] = useState(false);

  const isAdmin = user?.role === "tenant_admin";
  const employeeLoginUrl = tenant?.companyCode 
    ? `${window.location.origin}/login/${tenant.companyCode}`
    : null;

  const handleLogout = () => { logout(); setLocation("/"); };

  const handleCopyLoginUrl = async () => {
    if (employeeLoginUrl) {
      await navigator.clipboard.writeText(employeeLoginUrl);
      setCopiedLoginUrl(true);
      setTimeout(() => setCopiedLoginUrl(false), 2000);
    }
  };

  const isActive = (path: string) => location === path;
  const isScheduleActive = scheduleGroup.matchPaths.some(p => location.includes(p));
  const isReportsActive = reportsGroup.matchPaths.some(p => location.includes(p));

  return (
    <Sidebar>
      <SidebarHeader className="border-b px-4 py-3">
        <Link href="/admin" className="flex items-center gap-2">
          <Clock className="h-6 w-6 text-primary" />
          <span className="text-xl font-bold">PunchPlex</span>
        </Link>
        {tenant && <p className="text-xs text-muted-foreground mt-1">{tenant.name}</p>}
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNavItems.filter(item => !item.adminOnly || isAdmin).map(item => {
                const Icon = item.icon;
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={isActive(item.href)} data-testid={item.testId}>
                      <Link href={item.href}>
                        <Icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}

              <SidebarNavGroup
                group={scheduleGroup}
                isOpen={scheduleOpen}
                onOpenChange={setScheduleOpen}
                isGroupActive={isScheduleActive}
                isAdmin={isAdmin}
                isActive={isActive}
              />

              <SidebarNavGroup
                group={reportsGroup}
                isOpen={reportsOpen}
                onOpenChange={setReportsOpen}
                isGroupActive={isReportsActive}
                isAdmin={isAdmin}
                isActive={isActive}
              />

              {isAdmin && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={isActive(settingsItem.href)} data-testid={settingsItem.testId}>
                    <Link href={settingsItem.href}>
                      <settingsItem.icon className="h-4 w-4" />
                      <span>{settingsItem.title}</span>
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
            <Button variant="outline" size="sm" onClick={handleCopyLoginUrl} className="w-full justify-start" data-testid="button-copy-login-url">
              {copiedLoginUrl ? <><Check className="h-4 w-4 mr-2" />Copied</> : <><Link2 className="h-4 w-4 mr-2" />Copy Employee Login Link</>}
            </Button>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1 min-w-0">
              {user && <p className="text-sm font-medium truncate">{user.fullName}</p>}
              <p className="text-xs text-muted-foreground capitalize">{user?.role?.replace("_", " ")}</p>
            </div>
            <ThemeToggle />
            <Button variant="ghost" size="icon" onClick={handleLogout} data-testid="button-logout">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
