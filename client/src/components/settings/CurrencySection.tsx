import { DollarSign } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { LoadingSpinner } from "@/components/loading-spinner";
import { SaveButton } from "./SaveButton";
import { currencies, SettingsSectionProps } from "./types";

interface CurrencySectionProps extends SettingsSectionProps {
  currentCurrency: string;
  onCurrencyChange: (value: string) => void;
}

export function CurrencySection({
  isLoading,
  hasChanges,
  isPending,
  onSave,
  currentCurrency,
  onCurrencyChange,
}: CurrencySectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <DollarSign className="h-5 w-5" />
          Currency
        </CardTitle>
        <CardDescription>
          Set the currency used for displaying hourly rates and wages
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex justify-center py-8">
            <LoadingSpinner />
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <Label>Company currency</Label>
              <Select value={currentCurrency} onValueChange={onCurrencyChange}>
                <SelectTrigger className="w-64" data-testid="select-currency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {currencies.map((currency) => (
                    <SelectItem
                      key={currency.code}
                      value={currency.code}
                      data-testid={`option-currency-${currency.code.toLowerCase()}`}
                    >
                      {currency.symbol} - {currency.name} ({currency.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">
                This currency will be used when displaying employee hourly rates throughout the application.
              </p>
            </div>
            <SaveButton
              hasChanges={hasChanges}
              isPending={isPending}
              onSave={onSave}
              testId="button-save-currency-settings"
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
