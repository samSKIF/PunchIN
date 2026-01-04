export interface TenantSettings {
  availabilityEditPermission: "admin_only" | "admin_manager" | "admin_manager_employee";
  defaultWeeklyHoursLimit: number;
  currency: string;
}

export const currencies = [
  { code: "USD", name: "US Dollar", symbol: "$" },
  { code: "EUR", name: "Euro", symbol: "\u20AC" },
  { code: "GBP", name: "British Pound", symbol: "\u00A3" },
  { code: "CAD", name: "Canadian Dollar", symbol: "C$" },
  { code: "AUD", name: "Australian Dollar", symbol: "A$" },
  { code: "JPY", name: "Japanese Yen", symbol: "\u00A5" },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF" },
  { code: "CNY", name: "Chinese Yuan", symbol: "\u00A5" },
  { code: "INR", name: "Indian Rupee", symbol: "\u20B9" },
  { code: "AED", name: "UAE Dirham", symbol: "AED" },
  { code: "SAR", name: "Saudi Riyal", symbol: "SAR" },
  { code: "MXN", name: "Mexican Peso", symbol: "MX$" },
  { code: "BRL", name: "Brazilian Real", symbol: "R$" },
  { code: "KRW", name: "South Korean Won", symbol: "\u20A9" },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$" },
];

export const permissionLabels = {
  admin_only: "Admin Only",
  admin_manager: "Admin & Managers",
  admin_manager_employee: "Admin, Managers & Employees",
};

export const permissionDescriptions = {
  admin_only: "Only tenant administrators can edit employee availability",
  admin_manager: "Administrators and managers can edit employee availability",
  admin_manager_employee: "Administrators, managers, and employees themselves can edit availability",
};

export interface SettingsSectionProps {
  isLoading: boolean;
  hasChanges: boolean;
  isPending: boolean;
  onSave: () => void;
}
