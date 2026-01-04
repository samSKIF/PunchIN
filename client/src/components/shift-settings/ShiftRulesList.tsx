import { Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LoadingSpinner } from "@/components/loading-spinner";
import { EmptyState } from "@/components/empty-state";
import { ShiftRuleCard } from "./ShiftRuleCard";
import type { ShiftTemplate, SkillRole } from "./types";

interface ShiftRulesListProps {
  templates: ShiftTemplate[] | undefined;
  skillRoles: SkillRole[] | undefined;
  isLoading: boolean;
  onEdit: (template: ShiftTemplate) => void;
  onDelete: (id: string) => void;
  onAddNew: () => void;
}

export function ShiftRulesList({
  templates,
  skillRoles,
  isLoading,
  onEdit,
  onDelete,
  onAddNew,
}: ShiftRulesListProps) {
  if (isLoading) {
    return <LoadingSpinner className="py-12" />;
  }

  if (!templates || templates.length === 0) {
    return (
      <EmptyState
        icon={Clock}
        title="No shift templates yet"
        description="Create shift templates to quickly assign standard shifts to employees"
        actionLabel="Add Shift Template"
        onAction={onAddNew}
      />
    );
  }

  return (
    <Card>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Shift Name</TableHead>
            <TableHead>Time</TableHead>
            <TableHead>Default Role</TableHead>
            <TableHead className="w-[100px]">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {templates.map((template) => (
            <ShiftRuleCard
              key={template.id}
              template={template}
              skillRoles={skillRoles}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
