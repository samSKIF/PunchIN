import { Tag } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { SkillRole } from "@shared/schema";

interface SkillsSectionProps {
  skillRoles: SkillRole[] | undefined;
}

export function SkillsSection({ skillRoles }: SkillsSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Tag className="h-5 w-5" />
          Skills
        </CardTitle>
        <CardDescription>Assigned skills for scheduling</CardDescription>
      </CardHeader>
      <CardContent>
        {skillRoles && skillRoles.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {skillRoles.map((role) => (
              <div
                key={role.id}
                className="flex items-center gap-3 p-3 rounded-md border bg-card"
                data-testid={`skill-card-${role.id}`}
              >
                <div
                  className="w-10 h-10 rounded-md flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: role.color || "#6366f1" }}
                >
                  <Tag className="h-5 w-5 text-white" />
                </div>
                <span className="font-medium text-sm truncate">{role.name}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-6 text-muted-foreground">
            <Tag className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="text-sm">No skills assigned</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
