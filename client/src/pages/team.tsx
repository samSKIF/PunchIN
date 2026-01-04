import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Users } from "lucide-react";
import { AdminLayout } from "@/components/admin-layout";
import { EmptyState } from "@/components/empty-state";
import { LoadingSpinner } from "@/components/loading-spinner";
import { useAuth } from "@/lib/auth-context";
import { TeamFilters, TeamMemberTable, CreateEmployeeDialog } from "@/components/team";
import type { User } from "@shared/schema";

export default function TeamPage() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");

  const isAdmin = user?.role === "tenant_admin";

  const { data: employees = [], isLoading } = useQuery<User[]>({
    queryKey: ["/api/employees"],
  });

  const filteredEmployees = employees.filter((emp) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      emp.fullName.toLowerCase().includes(query) ||
      emp.username.toLowerCase().includes(query) ||
      (emp.email && emp.email.toLowerCase().includes(query)) ||
      (emp.jobTitle && emp.jobTitle.toLowerCase().includes(query))
    );
  });

  const handleEmployeeClick = (id: string) => {
    setLocation(`/admin/employees/${id}`);
  };

  if (isLoading) {
    return (
      <AdminLayout pageTitle="Team">
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout pageTitle="Team">
      <div className="p-6 space-y-6">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <TeamFilters
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />
          {isAdmin && <CreateEmployeeDialog />}
        </div>

        {filteredEmployees.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No team members found"
            description={searchQuery ? "Try a different search term." : "Add your first team member to get started."}
          />
        ) : (
          <TeamMemberTable
            employees={filteredEmployees}
            onEmployeeClick={handleEmployeeClick}
          />
        )}
      </div>
    </AdminLayout>
  );
}
