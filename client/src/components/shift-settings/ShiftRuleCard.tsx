import { Clock, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { formatTime12h, type ShiftTemplate, type SkillRole } from "./types";

interface ShiftRuleCardProps {
  template: ShiftTemplate;
  skillRoles?: SkillRole[];
  onEdit: (template: ShiftTemplate) => void;
  onDelete: (id: string) => void;
}

export function ShiftRuleCard({ template, skillRoles, onEdit, onDelete }: ShiftRuleCardProps) {
  const getRoleName = (roleId: string | null) => {
    if (!roleId) return null;
    const role = skillRoles?.find(r => r.id === roleId);
    return role?.name || null;
  };

  return (
    <TableRow data-testid={`row-shift-template-${template.id}`}>
      <TableCell>
        <div className="flex items-center gap-3">
          <div 
            className="h-9 w-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: `${template.color}20` }}
          >
            <Clock className="h-4 w-4" style={{ color: template.color || "#6366f1" }} />
          </div>
          <Badge 
            variant="outline" 
            style={{ 
              borderColor: template.color || "#6366f1",
              color: template.color || "#6366f1",
            }}
          >
            {template.name}
          </Badge>
        </div>
      </TableCell>
      <TableCell>
        <span className="text-sm">
          {formatTime12h(template.startTime)} - {formatTime12h(template.endTime)}
        </span>
      </TableCell>
      <TableCell>
        <span className="text-muted-foreground">
          {getRoleName(template.defaultRoleId) || "None"}
        </span>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onEdit(template)}
            data-testid={`button-edit-shift-template-${template.id}`}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onDelete(template.id)}
            data-testid={`button-delete-shift-template-${template.id}`}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
