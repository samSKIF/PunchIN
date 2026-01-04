import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface TenantStatsCardsProps {
  total: number;
  active: number;
  trial: number;
}

export function TenantStatsCards({ total, active, trial }: TenantStatsCardsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Total Tenants</CardDescription>
          <CardTitle className="text-4xl font-bold" data-testid="stat-total-tenants">
            {total}
          </CardTitle>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Active Subscriptions</CardDescription>
          <CardTitle className="text-4xl font-bold text-green-600" data-testid="stat-active-tenants">
            {active}
          </CardTitle>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Trial Accounts</CardDescription>
          <CardTitle className="text-4xl font-bold text-blue-600" data-testid="stat-trial-tenants">
            {trial}
          </CardTitle>
        </CardHeader>
      </Card>
    </div>
  );
}
