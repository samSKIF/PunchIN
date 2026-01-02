import { Badge } from "@/components/ui/badge";
import type { TimeEntryStatus, SubscriptionStatus } from "@shared/schema";

interface TimeStatusBadgeProps {
  status: TimeEntryStatus;
}

export function TimeStatusBadge({ status }: TimeStatusBadgeProps) {
  const config = {
    clocked_in: {
      label: "Clocked In",
      className: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
    },
    on_break: {
      label: "On Break",
      className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
    },
    clocked_out: {
      label: "Clocked Out",
      className: "bg-gray-100 text-gray-800 dark:bg-gray-800/50 dark:text-gray-400",
    },
  };

  const { label, className } = config[status];

  return (
    <Badge variant="outline" className={className} data-testid={`badge-status-${status}`}>
      {label}
    </Badge>
  );
}

interface SubscriptionBadgeProps {
  status: SubscriptionStatus;
}

export function SubscriptionBadge({ status }: SubscriptionBadgeProps) {
  const config = {
    active: {
      label: "Active",
      className: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
    },
    trial: {
      label: "Trial",
      className: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
    },
    suspended: {
      label: "Suspended",
      className: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
    },
    cancelled: {
      label: "Cancelled",
      className: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
    },
  };

  const { label, className } = config[status];

  return (
    <Badge variant="outline" className={className} data-testid={`badge-subscription-${status}`}>
      {label}
    </Badge>
  );
}

interface ActiveBadgeProps {
  isActive: boolean;
}

export function ActiveBadge({ isActive }: ActiveBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={
        isActive
          ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
          : "bg-gray-100 text-gray-800 dark:bg-gray-800/50 dark:text-gray-400"
      }
      data-testid={`badge-active-${isActive}`}
    >
      {isActive ? "Active" : "Inactive"}
    </Badge>
  );
}
