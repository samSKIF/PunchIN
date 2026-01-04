import { TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { ReportData } from "./types";

interface Props {
  reportData?: ReportData;
}

export function LaborBySkillReport({ reportData }: Props) {
  const laborBySkill = reportData?.laborBySkill || [];
  
  return (
    <div className="space-y-6" data-testid="labor-by-skill-report">
      <Card data-testid="card-labor-chart">
        <CardHeader>
          <CardTitle>Labor Hours by Skill Role</CardTitle>
        </CardHeader>
        <CardContent>
          {laborBySkill.length === 0 ? (
            <div className="h-[300px] flex items-center justify-center text-muted-foreground" data-testid="empty-labor-chart">
              No skill role data for selected period
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart 
                data={laborBySkill}
                layout="vertical"
              >
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis type="number" className="text-xs" />
                <YAxis dataKey="skillName" type="category" className="text-xs" width={120} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: "hsl(var(--card))", 
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                  }} 
                />
                <Legend />
                <Bar dataKey="scheduledHours" name="Scheduled Hours" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                <Bar dataKey="actualHours" name="Actual Hours" fill="hsl(var(--chart-2))" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {laborBySkill.map((skill, idx) => (
          <Card key={skill.skillName} data-testid={`skill-card-${idx}`}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: skill.color }}
                />
                <span data-testid={`skill-name-${idx}`}>{skill.skillName}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground text-sm">Scheduled</span>
                  <span className="font-medium" data-testid={`skill-scheduled-${idx}`}>{Math.round(skill.scheduledHours * 10) / 10}h</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground text-sm">Actual</span>
                  <span className="font-medium" data-testid={`skill-actual-${idx}`}>{Math.round(skill.actualHours * 10) / 10}h</span>
                </div>
                <div className="flex justify-between gap-2 items-center pt-2 border-t">
                  <span className="text-muted-foreground text-sm">Variance</span>
                  <div className="flex items-center gap-1">
                    {skill.actualHours >= skill.scheduledHours ? (
                      <TrendingUp className="h-3 w-3 text-green-500" />
                    ) : (
                      <TrendingDown className="h-3 w-3 text-destructive" />
                    )}
                    <span className={skill.actualHours >= skill.scheduledHours ? "text-green-600" : "text-destructive"} data-testid={`skill-variance-${idx}`}>
                      {Math.round((skill.actualHours - skill.scheduledHours) * 10) / 10}h
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
