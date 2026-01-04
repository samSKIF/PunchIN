import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Tag } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AdminLayout } from "@/components/admin-layout";
import { LoadingSpinner } from "@/components/loading-spinner";
import { EmptyState } from "@/components/empty-state";
import { useAuth } from "@/lib/auth-context";
import { SkillRoleCard, SkillRoleFormDialog } from "@/components/skill-roles";
import type { SkillRole } from "@shared/schema";

export default function SkillRolesPage() {
  const { user } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<SkillRole | null>(null);
  
  const isAdmin = user?.role === "tenant_admin";

  const { data: skillRoles, isLoading } = useQuery<SkillRole[]>({
    queryKey: ["/api/skill-roles"],
  });

  const handleEditRole = (role: SkillRole) => {
    setEditingRole(role);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingRole(null);
  };

  return (
    <AdminLayout pageTitle="Roles / Skills">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <p className="text-muted-foreground">
              {skillRoles?.length || 0} role{(skillRoles?.length || 0) !== 1 ? "s" : ""}
            </p>
          </div>
          {isAdmin && (
            <SkillRoleFormDialog
              isOpen={isDialogOpen}
              onOpenChange={setIsDialogOpen}
              editingRole={editingRole}
              onClose={handleCloseDialog}
            />
          )}
        </div>

        {isLoading ? (
          <LoadingSpinner className="py-12" />
        ) : skillRoles && skillRoles.length > 0 ? (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Role</TableHead>
                  <TableHead>Description</TableHead>
                  {isAdmin && <TableHead className="w-[100px]">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {skillRoles.map((role) => (
                  <SkillRoleCard
                    key={role.id}
                    role={role}
                    isAdmin={isAdmin}
                    onEdit={handleEditRole}
                  />
                ))}
              </TableBody>
            </Table>
          </Card>
        ) : (
          <EmptyState
            icon={Tag}
            title="No skill roles yet"
            description={isAdmin ? "Create skill roles to assign to employees for scheduling" : "No roles available to view"}
            actionLabel={isAdmin ? "Add Role" : undefined}
            onAction={isAdmin ? () => setIsDialogOpen(true) : undefined}
          />
        )}
      </div>
    </AdminLayout>
  );
}
