import { Building2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SubscriptionBadge } from "@/components/status-badge";
import type { Tenant, SubscriptionStatus } from "@shared/schema";

interface TenantCardProps {
  tenant: Tenant;
  onEdit: (tenant: Tenant) => void;
}

export function TenantCard({ tenant, onEdit }: TenantCardProps) {
  return (
    <Card className="hover-elevate" data-testid={`card-tenant-${tenant.id}`}>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg" data-testid={`text-tenant-name-${tenant.id}`}>
                {tenant.name}
              </CardTitle>
              <CardDescription className="text-xs">
                Code: <span className="font-mono font-semibold">{tenant.companyCode}</span> | Created {new Date(tenant.createdAt).toLocaleDateString()}
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <SubscriptionBadge status={tenant.subscriptionStatus as SubscriptionStatus} />
            <Button 
              size="icon" 
              variant="ghost" 
              onClick={() => onEdit(tenant)}
              data-testid={`button-edit-tenant-${tenant.id}`}
            >
              <Pencil className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
    </Card>
  );
}
