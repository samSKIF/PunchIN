import { Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LoadingSpinner } from "@/components/loading-spinner";
import { EmptyState } from "@/components/empty-state";
import { ShiftRuleCard } from "./ShiftRuleCard";
import type { ShiftTemplateWithRequirements } from "./types";

interface ShiftRulesListProps {
  templates: ShiftTemplateWithRequirements[] | undefined;
  isLoading: boolean;
  onEdit: (template: ShiftTemplateWithRequirements) => void;
  onDelete: (id: string) => void;
  onAddNew: () => void;
}

export function ShiftRulesList({
  templates,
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
        title="No shift slots yet"
        description="Create shift slots to define time blocks for scheduling"
        actionLabel="Add Shift Slot"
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
            <TableHead>Site</TableHead>
            <TableHead>Time</TableHead>
            <TableHead>Days</TableHead>
            <TableHead className="w-[100px]">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {templates.map((template) => (
            <ShiftRuleCard
              key={template.id}
              template={template}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
