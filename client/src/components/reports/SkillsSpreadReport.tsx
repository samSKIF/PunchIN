import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { LoadingSpinner } from "@/components/loading-spinner";
import { Users, ChevronDown, AlertCircle } from "lucide-react";
import type { SkillRole, User } from "@shared/schema";

interface EmployeeWithSkills extends User {
  skillRoles?: SkillRole[];
}

interface SkillsSpreadData {
  skillRoles: SkillRole[];
  employees: EmployeeWithSkills[];
}

function groupEmployeesBySkill(
  employees: EmployeeWithSkills[],
  skillRoles: SkillRole[]
): Map<string, EmployeeWithSkills[]> {
  const map = new Map<string, EmployeeWithSkills[]>();
  
  skillRoles.forEach(role => {
    const empsWithSkill = employees.filter(emp => 
      emp.skillRoles?.some(sr => sr.id === role.id)
    );
    if (empsWithSkill.length > 0) {
      map.set(role.id, empsWithSkill);
    }
  });

  const unassigned = employees.filter(emp => 
    !emp.skillRoles || emp.skillRoles.length === 0
  );
  if (unassigned.length > 0) {
    map.set("unassigned", unassigned);
  }

  return map;
}

export function SkillsSpreadReport() {
  const { data: skillRoles, isLoading: skillsLoading } = useQuery<SkillRole[]>({
    queryKey: ["/api/skill-roles"],
  });

  const { data: employees, isLoading: employeesLoading } = useQuery<EmployeeWithSkills[]>({
    queryKey: ["/api/employees", { includeSkills: true }],
  });

  if (skillsLoading || employeesLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="skills-spread-loading">
        <LoadingSpinner />
      </div>
    );
  }

  if (!skillRoles || !employees) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <AlertCircle className="h-8 w-8 mx-auto mb-2" />
          Unable to load skills data
        </CardContent>
      </Card>
    );
  }

  const employeesBySkill = groupEmployeesBySkill(employees, skillRoles);
  const totalEmployees = employees.length;
  const unassignedCount = employeesBySkill.get("unassigned")?.length || 0;

  return (
    <div className="space-y-6" data-testid="skills-spread-report">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm text-muted-foreground">Total Employees</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold" data-testid="text-total-employees">{totalEmployees}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm text-muted-foreground">Skill Roles</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold" data-testid="text-total-skills">{skillRoles.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm text-muted-foreground">Unassigned</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold" data-testid="text-unassigned-count">{unassignedCount}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Users className="h-4 w-4" />
            Employees by Skill
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[calc(100vh-400px)]">
            <div className="space-y-2">
              {skillRoles.map(role => {
                const roleEmployees = employeesBySkill.get(role.id) || [];
                if (roleEmployees.length === 0) {
                  return (
                    <div 
                      key={role.id} 
                      className="flex items-center justify-between p-3 rounded-md bg-muted/50"
                      data-testid={`skill-group-${role.id}`}
                    >
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-3 h-3 rounded-full" 
                          style={{ backgroundColor: role.color || "#6366f1" }} 
                        />
                        <span className="text-sm font-medium">{role.name}</span>
                      </div>
                      <Badge variant="secondary" className="text-xs">0</Badge>
                    </div>
                  );
                }
                return (
                  <Collapsible key={role.id} defaultOpen data-testid={`skill-group-${role.id}`}>
                    <CollapsibleTrigger className="flex items-center justify-between w-full p-3 rounded-md hover-elevate">
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-3 h-3 rounded-full" 
                          style={{ backgroundColor: role.color || "#6366f1" }} 
                        />
                        <span className="text-sm font-medium">{role.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-xs">{roleEmployees.length}</Badge>
                        <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
                      </div>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="pl-5 pt-1 space-y-1">
                      {roleEmployees.map(emp => (
                        <div 
                          key={emp.id} 
                          className="flex items-center gap-2 py-2 px-3 rounded-md bg-muted/30"
                          data-testid={`employee-item-${emp.id}`}
                        >
                          <div 
                            className="w-2 h-2 rounded-full" 
                            style={{ backgroundColor: role.color || "#6366f1" }} 
                          />
                          <span className="text-sm">{emp.fullName}</span>
                        </div>
                      ))}
                    </CollapsibleContent>
                  </Collapsible>
                );
              })}
              
              {unassignedCount > 0 && (
                <Collapsible defaultOpen data-testid="skill-group-unassigned">
                  <CollapsibleTrigger className="flex items-center justify-between w-full p-3 rounded-md hover-elevate">
                    <span className="text-sm font-medium text-muted-foreground">No Skill Assigned</span>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-xs">{unassignedCount}</Badge>
                      <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pl-5 pt-1 space-y-1">
                    {employeesBySkill.get("unassigned")?.map(emp => (
                      <div 
                        key={emp.id} 
                        className="flex items-center gap-2 py-2 px-3 rounded-md bg-muted/30"
                        data-testid={`employee-item-${emp.id}`}
                      >
                        <div className="w-2 h-2 rounded-full bg-muted-foreground" />
                        <span className="text-sm">{emp.fullName}</span>
                      </div>
                    ))}
                  </CollapsibleContent>
                </Collapsible>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
