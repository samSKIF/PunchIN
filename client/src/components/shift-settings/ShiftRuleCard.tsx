import { Clock, Pencil, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { formatTime12h, daysOfWeekOptions, type ShiftTemplateWithRequirements, type SkillRole } from "./types";

interface ShiftRuleCardProps {
  template: ShiftTemplateWithRequirements;
  skillRoles?: SkillRole[];
  onEdit: (template: ShiftTemplateWithRequirements) => void;
  onDelete: (id: string) => void;
}

export function ShiftRuleCard({ template, skillRoles, onEdit, onDelete }: ShiftRuleCardProps) {
  const getDaysLabel = () => {
    const days = template.daysOfWeek;
    if (!days || days.length === 0 || days.length === 7) return "All days";
    if (days.length === 5 && !days.includes("saturday") && !days.includes("sunday")) return "Weekdays";
    if (days.length === 2 && days.includes("saturday") && days.includes("sunday")) return "Weekends";
    return days.map(d => daysOfWeekOptions.find(o => o.value === d)?.label || d).join(", ");
  };

  const requirementsSummary = () => {
    if (!template.requirements || template.requirements.length === 0) return null;
    const total = template.requirements.reduce((sum, r) => sum + r.requiredCount, 0);
    return `${total} staff`;
  };

  return (
    <TableRow data-testid={`row-shift-template-${template.id}`}>
      <TableCell>
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full flex items-center justify-center" style={{ backgroundColor: `${template.color}20` }}>
            <Clock className="h-4 w-4" style={{ color: template.color || "#6366f1" }} />
          </div>
          <div className="flex flex-col gap-1">
            <Badge variant="outline" style={{ borderColor: template.color || "#6366f1", color: template.color || "#6366f1" }}>
              {template.name}
            </Badge>
            {!template.isActive && <Badge variant="secondary" className="text-xs">Inactive</Badge>}
          </div>
        </div>
      </TableCell>
      <TableCell>
        <span className="text-sm">{formatTime12h(template.startTime)} - {formatTime12h(template.endTime)}</span>
      </TableCell>
      <TableCell>
        <span className="text-sm text-muted-foreground">{getDaysLabel()}</span>
      </TableCell>
      <TableCell>
        {requirementsSummary() ? (
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <Users className="h-3 w-3" />
            {requirementsSummary()}
          </div>
        ) : (
          <span className="text-muted-foreground">-</span>
        )}
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => onEdit(template)} data-testid={`button-edit-shift-template-${template.id}`}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => onDelete(template.id)} data-testid={`button-delete-shift-template-${template.id}`}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
