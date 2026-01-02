import { Clock, Settings, MapPin, Tag, LogOut, ArrowLeft, Link2, Check, CalendarDays, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth-context";
import { useState } from "react";

interface AdminHeaderProps {
  activeTab?: "dashboard" | "employees";
  onTabChange?: (tab: "dashboard" | "employees") => void;
  showBackButton?: boolean;
  pageTitle?: string;
  pageDescription?: string;
}

export function AdminHeader({
  activeTab,
  onTabChange,
  showBackButton = false,
  pageTitle,
  pageDescription,
}: AdminHeaderProps) {
  const [, setLocation] = useLocation();
  const { user, tenant, logout } = useAuth();
  const [copiedLoginUrl, setCopiedLoginUrl] = useState(false);
  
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

  const handleBack = () => {
    window.history.back();
  };

  const goToDashboard = () => {
    if (onTabChange) {
      onTabChange("dashboard");
    } else {
      setLocation("/admin");
    }
  };

  const goToEmployees = () => {
    if (onTabChange) {
      onTabChange("employees");
    } else {
      setLocation("/admin");
    }
  };

  const isAdmin = user?.role === "tenant_admin";

  return (
    <header className="sticky top-0 z-50 bg-background border-b">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {showBackButton && (
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBack}
              data-testid="button-back"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
          )}
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setLocation("/admin")}>
            <Clock className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">PunchPlex</span>
          </div>
          {showBackButton && pageTitle && (
            <>
              <span className="text-muted-foreground hidden sm:inline">/</span>
              <span className="text-muted-foreground hidden sm:inline">{pageTitle}</span>
            </>
          )}
        </div>

        <nav className="flex items-center gap-1">
          <Button
            variant={activeTab === "dashboard" ? "secondary" : "ghost"}
            size="sm"
            onClick={goToDashboard}
            data-testid="nav-dashboard"
          >
            Dashboard
          </Button>
          <Button
            variant={activeTab === "employees" ? "secondary" : "ghost"}
            size="sm"
            onClick={goToEmployees}
            data-testid="nav-employees"
          >
            Employees
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation("/admin/scheduler")}
            data-testid="nav-scheduler"
          >
            <CalendarDays className="h-4 w-4 mr-1.5" />
            Scheduler
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation("/admin/reports")}
            data-testid="nav-reports"
          >
            <BarChart3 className="h-4 w-4 mr-1.5" />
            Reports
          </Button>
        </nav>

        <div className="flex items-center gap-2">
          {employeeLoginUrl && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyLoginUrl}
              className="hidden md:flex"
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
                  Copy Login Link
                </>
              )}
            </Button>
          )}
          {user && (
            <span className="text-sm text-muted-foreground hidden lg:block">
              {user.fullName}
            </span>
          )}
          <ThemeToggle />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" data-testid="nav-settings">
                <Settings className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {isAdmin && (
                <>
                  <DropdownMenuItem onClick={() => setLocation("/admin/locations")} data-testid="nav-locations">
                    <MapPin className="h-4 w-4 mr-2" />
                    Locations
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setLocation("/admin/skill-roles")} data-testid="nav-skill-roles">
                    <Tag className="h-4 w-4 mr-2" />
                    Skill Roles
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setLocation("/admin/settings")} data-testid="nav-tenant-settings">
                    <Settings className="h-4 w-4 mr-2" />
                    Settings
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuItem onClick={handleLogout} data-testid="button-logout">
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
