import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { User } from "@shared/schema";

interface TeamMemberRowProps {
  employee: User;
  onRowClick: (id: string) => void;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function TeamMemberRow({ employee, onRowClick }: TeamMemberRowProps) {
  return (
    <TableRow
      className="cursor-pointer hover-elevate"
      onClick={() => onRowClick(employee.id)}
      data-testid={`row-employee-${employee.id}`}
    >
      <TableCell>
        <div className="flex items-center gap-3">
          <Avatar className="h-8 w-8">
            <AvatarImage src={employee.profilePictureUrl || undefined} />
            <AvatarFallback className="text-xs">
              {getInitials(employee.fullName)}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium">{employee.fullName}</p>
            <p className="text-xs text-muted-foreground">@{employee.username}</p>
          </div>
        </div>
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {employee.jobTitle || "-"}
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        <Badge variant={employee.role === "manager" ? "default" : "secondary"}>
          {employee.role}
        </Badge>
      </TableCell>
      <TableCell className="hidden lg:table-cell">
        <Badge variant={employee.isActive ? "default" : "outline"}>
          {employee.isActive ? "Active" : "Inactive"}
        </Badge>
      </TableCell>
      <TableCell className="text-right">
        <Button
          variant="ghost"
          size="icon"
          onClick={(e) => {
            e.stopPropagation();
            onRowClick(employee.id);
          }}
          data-testid={`button-view-employee-${employee.id}`}
        >
          <Pencil className="h-4 w-4" />
        </Button>
      </TableCell>
    </TableRow>
  );
}
