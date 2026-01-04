import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { FullPageLoader } from "@/components/loading-spinner";
import LoginPage from "@/pages/login";
import SuperAdminLoginPage from "@/pages/super-admin-login";
import EmployeeLoginPage from "@/pages/employee-login";
import SuperAdminDashboard from "@/pages/super-admin-dashboard";
import TenantAdminDashboard from "@/pages/tenant-admin-dashboard";
import LocationsPage from "@/pages/locations";
import SkillRolesPage from "@/pages/skill-roles";
import ShiftSettingsPage from "@/pages/shift-settings";
import StaffingPlanPage from "@/pages/staffing-plan";
import EmployeePunchPage from "@/pages/employee-punch";
import EmployeeProfilePage from "@/pages/employee-profile";
import SettingsPage from "@/pages/settings";
import SchedulerPage from "@/pages/scheduler";
import ReportsPage from "@/pages/reports";
import TeamPage from "@/pages/team";
import TeamAvailabilityPage from "@/pages/team-availability";
import NotFound from "@/pages/not-found";

function ProtectedRoute({ 
  component: Component, 
  allowedRoles 
}: { 
  component: React.ComponentType; 
  allowedRoles: string[];
}) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <FullPageLoader />;
  }

  if (!user) {
    window.location.href = "/";
    return null;
  }

  if (!allowedRoles.includes(user.role)) {
    window.location.href = "/";
    return null;
  }

  return <Component />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={LoginPage} />
      <Route path="/login/saas" component={SuperAdminLoginPage} />
      <Route path="/login/:companyCode" component={EmployeeLoginPage} />
      <Route path="/super-admin">
        {() => (
          <ProtectedRoute 
            component={SuperAdminDashboard} 
            allowedRoles={["super_admin"]} 
          />
        )}
      </Route>
      <Route path="/admin">
        {() => (
          <ProtectedRoute 
            component={TenantAdminDashboard} 
            allowedRoles={["tenant_admin", "manager"]} 
          />
        )}
      </Route>
      <Route path="/admin/team">
        {() => (
          <ProtectedRoute 
            component={TeamPage} 
            allowedRoles={["tenant_admin", "manager"]} 
          />
        )}
      </Route>
      <Route path="/admin/availability">
        {() => (
          <ProtectedRoute 
            component={TeamAvailabilityPage} 
            allowedRoles={["tenant_admin", "manager"]} 
          />
        )}
      </Route>
      <Route path="/admin/locations">
        {() => (
          <ProtectedRoute 
            component={LocationsPage} 
            allowedRoles={["tenant_admin", "manager"]} 
          />
        )}
      </Route>
      <Route path="/admin/skill-roles">
        {() => (
          <ProtectedRoute 
            component={SkillRolesPage} 
            allowedRoles={["tenant_admin", "manager"]} 
          />
        )}
      </Route>
      <Route path="/admin/shift-settings">
        {() => (
          <ProtectedRoute 
            component={ShiftSettingsPage} 
            allowedRoles={["tenant_admin"]} 
          />
        )}
      </Route>
      <Route path="/admin/staffing-plan">
        {() => (
          <ProtectedRoute 
            component={StaffingPlanPage} 
            allowedRoles={["tenant_admin", "manager"]} 
          />
        )}
      </Route>
      <Route path="/admin/employees/:id">
        {() => (
          <ProtectedRoute 
            component={EmployeeProfilePage} 
            allowedRoles={["tenant_admin", "manager"]} 
          />
        )}
      </Route>
      <Route path="/admin/settings">
        {() => (
          <ProtectedRoute 
            component={SettingsPage} 
            allowedRoles={["tenant_admin"]} 
          />
        )}
      </Route>
      <Route path="/admin/scheduler">
        {() => (
          <ProtectedRoute 
            component={SchedulerPage} 
            allowedRoles={["tenant_admin", "manager"]} 
          />
        )}
      </Route>
      <Route path="/admin/reports/:reportType">
        {() => (
          <ProtectedRoute 
            component={ReportsPage} 
            allowedRoles={["tenant_admin", "manager"]} 
          />
        )}
      </Route>
      <Route path="/admin/reports">
        {() => (
          <ProtectedRoute 
            component={ReportsPage} 
            allowedRoles={["tenant_admin", "manager"]} 
          />
        )}
      </Route>
      <Route path="/punch">
        {() => (
          <ProtectedRoute 
            component={EmployeePunchPage} 
            allowedRoles={["employee", "manager", "tenant_admin"]} 
          />
        )}
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <Toaster />
          <Router />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
