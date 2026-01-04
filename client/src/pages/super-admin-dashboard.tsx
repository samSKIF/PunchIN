import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Building2, LogOut, Search, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
import { EmptyState } from "@/components/empty-state";
import { LoadingSpinner } from "@/components/loading-spinner";
import { useAuth } from "@/lib/auth-context";
import { TenantStatsCards, TenantCard, CreateTenantDialog, EditTenantDialog } from "@/components/super-admin";
import type { Tenant } from "@shared/schema";

export default function SuperAdminDashboard() {
  const [, setLocation] = useLocation();
  const { logout } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: tenants, isLoading } = useQuery<Tenant[]>({
    queryKey: ["/api/tenants"],
  });

  const handleEditTenant = (tenant: Tenant) => {
    setEditingTenant(tenant);
    setIsEditDialogOpen(true);
  };

  const handleLogout = () => {
    logout();
    setLocation("/");
  };

  const filteredTenants = tenants?.filter((tenant) =>
    tenant.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const stats = {
    total: tenants?.length || 0,
    active: tenants?.filter((t) => t.subscriptionStatus === "active").length || 0,
    trial: tenants?.filter((t) => t.subscriptionStatus === "trial").length || 0,
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-background border-b">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Clock className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">PunchPlex</span>
            <span className="text-xs bg-primary text-primary-foreground px-2 py-0.5 rounded-md font-medium">
              Super Admin
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="icon" onClick={handleLogout} data-testid="button-logout">
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold" data-testid="text-page-title">
              Tenant Management
            </h1>
            <p className="text-muted-foreground mt-1">
              Manage all companies using PunchPlex
            </p>
          </div>
          <CreateTenantDialog open={isDialogOpen} onOpenChange={setIsDialogOpen} />
        </div>

        <TenantStatsCards total={stats.total} active={stats.active} trial={stats.trial} />

        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search tenants..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-tenants"
          />
        </div>

        {isLoading ? (
          <LoadingSpinner className="py-12" />
        ) : filteredTenants && filteredTenants.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTenants.map((tenant) => (
              <TenantCard key={tenant.id} tenant={tenant} onEdit={handleEditTenant} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Building2}
            title="No tenants yet"
            description="Create your first tenant to get started with PunchPlex"
            actionLabel="Create Tenant"
            onAction={() => setIsDialogOpen(true)}
          />
        )}

        <EditTenantDialog
          open={isEditDialogOpen}
          onOpenChange={setIsEditDialogOpen}
          tenant={editingTenant}
          onClose={() => setEditingTenant(null)}
        />
      </main>
    </div>
  );
}
