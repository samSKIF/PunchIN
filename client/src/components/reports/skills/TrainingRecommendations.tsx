import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GraduationCap, AlertCircle, Users } from "lucide-react";
import type { TrainingRecommendation } from "@shared/api-types";

interface TrainingRecommendationsProps {
  recommendations: TrainingRecommendation[];
}

function getPriorityBadgeVariant(priority: TrainingRecommendation["priority"]) {
  switch (priority) {
    case "high":
      return "destructive";
    case "medium":
      return "outline";
    case "low":
      return "secondary";
    default:
      return "secondary";
  }
}

export function TrainingRecommendationsCard({ recommendations }: TrainingRecommendationsProps) {
  if (recommendations.length === 0) {
    return (
      <Card data-testid="training-recommendations">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <GraduationCap className="h-5 w-5" />
            Training Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <AlertCircle className="h-8 w-8 mb-2" />
            <p>All skills are adequately covered</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid="training-recommendations">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <GraduationCap className="h-5 w-5" />
          Training Recommendations
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {recommendations.map((rec) => (
            <div
              key={rec.skillId}
              className="border rounded-md p-4"
              data-testid={`recommendation-${rec.skillId}`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: rec.color }}
                  />
                  <span className="font-medium">{rec.skillName}</span>
                </div>
                <Badge variant={getPriorityBadgeVariant(rec.priority)}>
                  {rec.priority} priority
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground mb-3">{rec.reason}</p>
              {rec.suggestedTrainees.length > 0 && (
                <div className="flex items-center gap-2 text-sm">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Consider training:</span>
                  <span>{rec.suggestedTrainees.join(", ")}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
