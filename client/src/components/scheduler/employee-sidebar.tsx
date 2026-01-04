import { Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DraggableEmployee } from "./scheduler-cells";
import type { SkillRole } from "@shared/schema";
import type { EmployeeWithSkills } from "./types";

interface EmployeeSidebarProps {
  skillRoles: SkillRole[] | undefined;
  employeesBySkillRole: Map<string, EmployeeWithSkills[]>;
}

/**
 * Sidebar displaying employees grouped by skill role for drag-and-drop scheduling.
 */
export function EmployeeSidebar({ skillRoles, employeesBySkillRole }: EmployeeSidebarProps) {
  return (
    <Card className="w-64 shrink-0">
      <CardHeader className="py-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <Users className="h-4 w-4" />
          Employees by Skill
        </CardTitle>
      </CardHeader>
      <CardContent className="p-2">
        <ScrollArea className="h-[calc(100vh-280px)]">
          <div className="space-y-2">
            {skillRoles?.map(role => {
              const roleEmployees = employeesBySkillRole.get(role.id) || [];
              if (roleEmployees.length === 0) return null;
              return (
                <Collapsible key={role.id} defaultOpen>
                  <CollapsibleTrigger className="flex items-center justify-between w-full p-2 rounded-md hover-elevate">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: role.color || "#6366f1" }} 
                      />
                      <span className="text-sm font-medium">{role.name}</span>
                    </div>
                    <Badge variant="secondary" className="text-xs">{roleEmployees.length}</Badge>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pl-2 pt-1 space-y-1">
                    {roleEmployees.map(emp => (
                      <DraggableEmployee 
                        key={`${emp.id}-${role.id}`} 
                        employee={emp} 
                        skillRoleId={role.id}
                        skillRoleColor={role.color || "#6366f1"}
                      />
                    ))}
                  </CollapsibleContent>
                </Collapsible>
              );
            })}
            
            {(employeesBySkillRole.get("unassigned")?.length || 0) > 0 && (
              <Collapsible defaultOpen>
                <CollapsibleTrigger className="flex items-center justify-between w-full p-2 rounded-md hover-elevate">
                  <span className="text-sm font-medium text-muted-foreground">No Skill Assigned</span>
                  <Badge variant="secondary" className="text-xs">
                    {employeesBySkillRole.get("unassigned")?.length || 0}
                  </Badge>
                </CollapsibleTrigger>
                <CollapsibleContent className="pl-2 pt-1 space-y-1">
                  {employeesBySkillRole.get("unassigned")?.map(emp => (
                    <DraggableEmployee 
                      key={`${emp.id}-unassigned`} 
                      employee={emp} 
                      skillRoleId={null}
                      skillRoleColor={undefined}
                    />
                  ))}
                </CollapsibleContent>
              </Collapsible>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
