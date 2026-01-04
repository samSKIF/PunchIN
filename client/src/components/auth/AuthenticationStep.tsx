import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Key, Lock, Fingerprint, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { PinPad } from "@/components/pin-pad";
import { passwordLoginSchema, type PasswordLoginForm, type AuthMethod, type AuthMethods } from "./types";

interface AuthenticationStepProps {
  username: string;
  authMethods: AuthMethods;
  selectedMethod: AuthMethod;
  onMethodChange: (method: AuthMethod) => void;
  onPinSubmit: (pin: string) => Promise<void>;
  onPasswordSubmit: (password: string) => Promise<void>;
  onBiometricSubmit: () => Promise<void>;
  onBack: () => void;
  isLoading: boolean;
  isBiometricLoading: boolean;
}

export function AuthenticationStep({
  username,
  authMethods,
  selectedMethod,
  onMethodChange,
  onPinSubmit,
  onPasswordSubmit,
  onBiometricSubmit,
  onBack,
  isLoading,
  isBiometricLoading,
}: AuthenticationStepProps) {
  const [pin, setPin] = useState("");

  const passwordForm = useForm<PasswordLoginForm>({
    resolver: zodResolver(passwordLoginSchema),
    defaultValues: {
      password: "",
    },
  });

  const getAvailableMethods = (): { method: AuthMethod; label: string; icon: typeof Key }[] => {
    const methods: { method: AuthMethod; label: string; icon: typeof Key }[] = [];
    if (authMethods.hasPin) methods.push({ method: "pin", label: "PIN", icon: Key });
    if (authMethods.hasPassword) methods.push({ method: "password", label: "Password", icon: Lock });
    if (authMethods.hasWebauthn) methods.push({ method: "biometric", label: "Face ID / Touch ID", icon: Fingerprint });
    return methods;
  };

  const handlePinSubmit = async () => {
    await onPinSubmit(pin);
    setPin("");
  };

  const handlePasswordSubmit = async (data: PasswordLoginForm) => {
    await onPasswordSubmit(data.password);
    passwordForm.reset();
  };

  const availableMethods = getAvailableMethods();

  return (
    <div className="space-y-4">
      <div className="text-center mb-4">
        <p className="text-sm text-muted-foreground">
          Signing in as <span className="font-semibold">{username}</span>
        </p>
      </div>

      {availableMethods.length > 1 && (
        <div className="flex gap-2 justify-center mb-4 flex-wrap">
          {availableMethods.map(({ method, label, icon: Icon }) => (
            <Button
              key={method}
              variant={selectedMethod === method ? "default" : "outline"}
              size="sm"
              onClick={() => onMethodChange(method)}
              data-testid={`button-method-${method}`}
              className="toggle-elevate"
            >
              <Icon className="h-4 w-4 mr-1" />
              {label}
            </Button>
          ))}
        </div>
      )}

      {selectedMethod === "pin" && (
        <PinPad
          value={pin}
          onChange={setPin}
          onSubmit={handlePinSubmit}
          disabled={isLoading}
        />
      )}

      {selectedMethod === "password" && (
        <Form {...passwordForm}>
          <form onSubmit={passwordForm.handleSubmit(handlePasswordSubmit)} className="space-y-4">
            <FormField
              control={passwordForm.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      {...field}
                      data-testid="input-employee-password"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              type="submit"
              className="w-full"
              disabled={isLoading}
              data-testid="button-password-submit"
            >
              {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Sign In
            </Button>
          </form>
        </Form>
      )}

      {selectedMethod === "biometric" && (
        <div className="space-y-4">
          <div className="text-center py-6">
            <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
              <Fingerprint className="h-8 w-8 text-primary" />
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Use Face ID, Touch ID, or your device's biometric authentication to sign in.
            </p>
            <Button
              onClick={onBiometricSubmit}
              disabled={isBiometricLoading}
              className="w-full"
              data-testid="button-biometric-authenticate"
            >
              {isBiometricLoading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Fingerprint className="h-4 w-4 mr-2" />
              )}
              Authenticate with Biometrics
            </Button>
          </div>
        </div>
      )}

      <Button
        variant="ghost"
        className="w-full mt-4"
        onClick={onBack}
        data-testid="button-back-to-username"
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Username
      </Button>
    </div>
  );
}
