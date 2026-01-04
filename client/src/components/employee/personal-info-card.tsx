/**
 * Personal Info Card Component - Displays employee personal information
 * @module components/employee/personal-info-card
 */
import { User, Mail, Phone, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { SafeEmployee } from "./employee-types";

interface PersonalInfoCardProps {
  employee: SafeEmployee;
}

export function PersonalInfoCard({ employee }: PersonalInfoCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <User className="h-5 w-5" />
          Personal Information
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Full Name</p>
            <p className="font-medium">{employee.fullName}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Username</p>
            <p className="font-medium">@{employee.username}</p>
          </div>
        </div>
        
        {employee.email && (
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <span>{employee.email}</span>
          </div>
        )}
        
        {employee.phone && (
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-muted-foreground" />
            <span>{employee.phone}</span>
          </div>
        )}
        
        {employee.identityDocumentType && (
          <div className="pt-2 border-t">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Identity Document</p>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span>{employee.identityDocumentType.replace("_", " ")}</span>
              {employee.identityDocumentNumber && (
                <span className="text-muted-foreground">- {employee.identityDocumentNumber}</span>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
