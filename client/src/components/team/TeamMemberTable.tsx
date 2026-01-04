import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TeamMemberRow } from "./TeamMemberRow";
import type { User } from "@shared/schema";

interface TeamMemberTableProps {
  employees: User[];
  onEmployeeClick: (id: string) => void;
}

export function TeamMemberTable({ employees, onEmployeeClick }: TeamMemberTableProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Team Members</CardTitle>
        <CardDescription>
          {employees.length} {employees.length === 1 ? "member" : "members"}
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead className="hidden md:table-cell">Job Title</TableHead>
              <TableHead className="hidden sm:table-cell">Role</TableHead>
              <TableHead className="hidden lg:table-cell">Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {employees.map((emp) => (
              <TeamMemberRow
                key={emp.id}
                employee={emp}
                onRowClick={onEmployeeClick}
              />
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
