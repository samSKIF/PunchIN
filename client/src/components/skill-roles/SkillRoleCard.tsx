import { useMutation } from "@tanstack/react-query";
import { Pencil, Trash2, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { SkillRole } from "@shared/schema";

interface SkillRoleCardProps {
  role: SkillRole;
  isAdmin: boolean;
  onEdit: (role: SkillRole) => void;
}

export function SkillRoleCard({ role, isAdmin, onEdit }: SkillRoleCardProps) {
  const { toast } = useToast();

  const deleteRoleMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/skill-roles/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/skill-roles"] });
      toast({
        title: "Role deleted",
        description: "The skill role has been removed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete role. Please try again.",
        variant: "destructive",
      });
    },
  });

  return (
    <TableRow data-testid={`row-role-${role.id}`}>
      <TableCell>
        <div className="flex items-center gap-3">
          <div 
            className="h-9 w-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: `${role.color}20` }}
          >
            <Tag className="h-4 w-4" style={{ color: role.color || "#6366f1" }} />
          </div>
          <Badge 
            variant="outline" 
            style={{ 
              borderColor: role.color || "#6366f1",
              color: role.color || "#6366f1",
            }}
          >
            {role.name}
          </Badge>
        </div>
      </TableCell>
      <TableCell>
        <span className="text-muted-foreground">
          {role.description || "No description"}
        </span>
      </TableCell>
      {isAdmin && (
        <TableCell>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(role)}
              data-testid={`button-edit-role-${role.id}`}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => deleteRoleMutation.mutate(role.id)}
              data-testid={`button-delete-role-${role.id}`}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        </TableCell>
      )}
    </TableRow>
  );
}
