import { Button } from "@/components/ui/button";
import { Delete, CornerDownLeft } from "lucide-react";

interface PinPadProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  maxLength?: number;
  disabled?: boolean;
}

export function PinPad({ value, onChange, onSubmit, maxLength = 4, disabled = false }: PinPadProps) {
  const handleDigit = (digit: string) => {
    if (value.length < maxLength) {
      onChange(value + digit);
    }
  };

  const handleBackspace = () => {
    onChange(value.slice(0, -1));
  };

  const handleClear = () => {
    onChange("");
  };

  const digits = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

  return (
    <div className="w-full max-w-xs mx-auto">
      <div className="flex justify-center gap-3 mb-6">
        {Array.from({ length: maxLength }).map((_, i) => (
          <div
            key={i}
            className="w-4 h-4 rounded-full border-2 border-muted-foreground transition-colors"
            style={{
              backgroundColor: i < value.length ? "hsl(var(--primary))" : "transparent",
              borderColor: i < value.length ? "hsl(var(--primary))" : undefined,
            }}
            data-testid={`pin-dot-${i}`}
          />
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {digits.map((digit) => (
          <Button
            key={digit}
            variant="outline"
            className="h-16 text-2xl font-mono font-semibold"
            onClick={() => handleDigit(digit)}
            disabled={disabled || value.length >= maxLength}
            data-testid={`button-pin-${digit}`}
          >
            {digit}
          </Button>
        ))}

        <Button
          variant="outline"
          className="h-16"
          onClick={handleClear}
          disabled={disabled || value.length === 0}
          data-testid="button-pin-clear"
        >
          <span className="text-sm font-medium">Clear</span>
        </Button>

        <Button
          variant="outline"
          className="h-16 text-2xl font-mono font-semibold"
          onClick={() => handleDigit("0")}
          disabled={disabled || value.length >= maxLength}
          data-testid="button-pin-0"
        >
          0
        </Button>

        <Button
          variant="outline"
          className="h-16"
          onClick={handleBackspace}
          disabled={disabled || value.length === 0}
          data-testid="button-pin-backspace"
        >
          <Delete className="h-5 w-5" />
        </Button>
      </div>

      <Button
        className="w-full h-14 mt-4 text-lg font-semibold"
        onClick={onSubmit}
        disabled={disabled || value.length !== maxLength}
        data-testid="button-pin-submit"
      >
        <CornerDownLeft className="h-5 w-5 mr-2" />
        Enter
      </Button>
    </div>
  );
}
