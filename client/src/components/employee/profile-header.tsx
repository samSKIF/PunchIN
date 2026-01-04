/**
 * Profile Header Component - Displays employee profile header
 * @module components/employee/profile-header
 */
import { Pencil } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ActiveBadge } from "@/components/status-badge";
import { getInitials } from "./employee-utils";
import type { SafeEmployee } from "./employee-types";

interface ProfileHeaderProps {
  employee: SafeEmployee;
  isAdmin?: boolean;
  onEdit?: () => void;
}

export function ProfileHeader({ employee, isAdmin, onEdit }: ProfileHeaderProps) {
  return (
    <div className="relative mb-8">
      <div className="h-32 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent rounded-xl" />
      
      <div className="absolute -bottom-16 left-8 flex items-end gap-6">
        <Avatar className="h-32 w-32 border-4 border-background shadow-xl">
          {employee.profilePictureUrl ? (
            <AvatarImage src={employee.profilePictureUrl} alt={employee.fullName} />
          ) : null}
          <AvatarFallback className="text-3xl bg-primary text-primary-foreground">
            {getInitials(employee.fullName)}
          </AvatarFallback>
        </Avatar>
        
        <div className="pb-2">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl font-bold" data-testid="text-employee-name">
              {employee.fullName}
            </h1>
            <ActiveBadge isActive={employee.isActive} />
            <Badge variant="outline" className="capitalize">
              {employee.role.replace("_", " ")}
            </Badge>
            {isAdmin && onEdit && (
              <Button
                variant="outline"
                size="sm"
                onClick={onEdit}
                data-testid="button-edit-employee"
              >
                <Pencil className="h-4 w-4 mr-2" />
                Edit
              </Button>
            )}
          </div>
          <p className="text-muted-foreground mt-1">
            @{employee.username}
            {employee.jobTitle && ` - ${employee.jobTitle}`}
          </p>
        </div>
      </div>
    </div>
  );
}
