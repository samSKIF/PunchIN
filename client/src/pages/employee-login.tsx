import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Clock, Users, ArrowLeft, Key, Lock, Fingerprint, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { PinPad } from "@/components/pin-pad";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/lib/auth-context";
import { apiRequest } from "@/lib/queryClient";
import { useQuery } from "@tanstack/react-query";
import { LoadingSpinner } from "@/components/loading-spinner";
import { startAuthentication } from "@simplewebauthn/browser";

const employeeLoginSchema = z.object({
  username: z.string().min(1, "Username is required"),
});

const passwordLoginSchema = z.object({
  password: z.string().min(1, "Password is required"),
});

type EmployeeLoginForm = z.infer<typeof employeeLoginSchema>;
type PasswordLoginForm = z.infer<typeof passwordLoginSchema>;

type AuthMethod = "pin" | "password" | "biometric";

interface TenantInfo {
  id: string;
  name: string;
  companyCode: string;
}

interface AuthMethods {
  hasPin: boolean;
  hasPassword: boolean;
  hasWebauthn: boolean;
  userId?: string;
}

export default function EmployeeLoginPage() {
  const [, setLocation] = useLocation();
  const params = useParams<{ companyCode: string }>();
  const companyCode = params.companyCode?.toUpperCase() || "";
  const { toast } = useToast();
  const { login } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [employeePin, setEmployeePin] = useState("");
  const [step, setStep] = useState<"username" | "auth">("username");
  const [username, setUsername] = useState("");
  const [authMethods, setAuthMethods] = useState<AuthMethods | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<AuthMethod | null>(null);
  const [isBiometricLoading, setIsBiometricLoading] = useState(false);

  const { data: tenantInfo, isLoading: isLoadingTenant, error: tenantError } = useQuery<TenantInfo>({
    queryKey: ["/api/tenants/by-code", companyCode],
    queryFn: async () => {
      const response = await fetch(`/api/tenants/by-code/${companyCode}`);
      if (!response.ok) {
        throw new Error("Company not found");
      }
      return response.json();
    },
    enabled: !!companyCode,
    retry: false,
  });

  const usernameForm = useForm<EmployeeLoginForm>({
    resolver: zodResolver(employeeLoginSchema),
    defaultValues: {
      username: "",
    },
  });

  const passwordForm = useForm<PasswordLoginForm>({
    resolver: zodResolver(passwordLoginSchema),
    defaultValues: {
      password: "",
    },
  });

  const handleUsernameSubmit = async (data: EmployeeLoginForm) => {
    setIsLoading(true);
    try {
      const response = await apiRequest("POST", "/api/auth/check-methods", {
        companyCode,
        username: data.username,
      });
      const methods: AuthMethods = await response.json();
      
      setUsername(data.username);
      setAuthMethods(methods);
      
      const availableMethods: AuthMethod[] = [];
      if (methods.hasPin) availableMethods.push("pin");
      if (methods.hasPassword) availableMethods.push("password");
      if (methods.hasWebauthn) availableMethods.push("biometric");
      
      if (availableMethods.length === 0) {
        toast({
          title: "No auth methods",
          description: "This account has no login methods configured. Please contact your administrator.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }
      
      setSelectedMethod(availableMethods[0]);
      setStep("auth");
    } catch (error) {
      toast({
        title: "Error",
        description: "Unable to check login options. Please try again.",
        variant: "destructive",
      });
    }
    setIsLoading(false);
  };

  const handlePinSubmit = async () => {
    setIsLoading(true);
    try {
      const response = await apiRequest("POST", "/api/auth/login/employee", {
        companyCode: companyCode,
        username: username,
        pin: employeePin,
      });
      const result = await response.json();
      login(result.user);
      toast({
        title: "Welcome!",
        description: "You have successfully logged in.",
      });
      window.location.href = "/punch";
    } catch (error) {
      toast({
        title: "Login failed",
        description: "Invalid username or PIN. Please try again.",
        variant: "destructive",
      });
      setEmployeePin("");
      setIsLoading(false);
    }
  };

  const handlePasswordSubmit = async (data: PasswordLoginForm) => {
    setIsLoading(true);
    try {
      const response = await apiRequest("POST", "/api/auth/login/employee-password", {
        companyCode: companyCode,
        username: username,
        password: data.password,
      });
      const result = await response.json();
      login(result.user);
      toast({
        title: "Welcome!",
        description: "You have successfully logged in.",
      });
      window.location.href = "/punch";
    } catch (error) {
      toast({
        title: "Login failed",
        description: "Invalid username or password. Please try again.",
        variant: "destructive",
      });
      passwordForm.reset();
      setIsLoading(false);
    }
  };

  const handleBiometricLogin = async () => {
    if (!authMethods?.userId) {
      toast({
        title: "Error",
        description: "Unable to start biometric authentication.",
        variant: "destructive",
      });
      return;
    }

    setIsBiometricLoading(true);
    try {
      const beginResponse = await apiRequest("POST", "/api/auth/webauthn/authenticate/begin", {
        userId: authMethods.userId,
        companyCode,
        username,
      });
      const options = await beginResponse.json();

      const credential = await startAuthentication({ optionsJSON: options });

      const finishResponse = await apiRequest("POST", "/api/auth/webauthn/authenticate/finish", {
        credential,
        userId: authMethods.userId,
        companyCode,
      });
      const result = await finishResponse.json();
      
      login(result.user);
      toast({
        title: "Welcome!",
        description: "You have successfully logged in.",
      });
      window.location.href = "/punch";
    } catch (error: any) {
      console.error("Biometric login error:", error);
      let message = "Biometric authentication failed. Please try again.";
      if (error.name === "NotAllowedError") {
        message = "Biometric authentication was cancelled.";
      } else if (error.name === "SecurityError") {
        message = "Biometric authentication is not available on this device.";
      }
      toast({
        title: "Login failed",
        description: message,
        variant: "destructive",
      });
    }
    setIsBiometricLoading(false);
  };

  const handleBackToUsername = () => {
    setStep("username");
    setEmployeePin("");
    setAuthMethods(null);
    setSelectedMethod(null);
    passwordForm.reset();
  };

  const getAvailableMethods = (): { method: AuthMethod; label: string; icon: typeof Key }[] => {
    if (!authMethods) return [];
    const methods: { method: AuthMethod; label: string; icon: typeof Key }[] = [];
    if (authMethods.hasPin) methods.push({ method: "pin", label: "PIN", icon: Key });
    if (authMethods.hasPassword) methods.push({ method: "password", label: "Password", icon: Lock });
    if (authMethods.hasWebauthn) methods.push({ method: "biometric", label: "Face ID / Touch ID", icon: Fingerprint });
    return methods;
  };

  if (isLoadingTenant) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (tenantError || !tenantInfo) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <header className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-2">
            <Clock className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">PunchPlex</span>
          </div>
          <ThemeToggle />
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="w-full max-w-md">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl font-bold text-destructive">
                Company Not Found
              </CardTitle>
              <CardDescription>
                The company code "{companyCode}" was not found. Please check with your employer for the correct login link.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setLocation("/")}
                data-testid="button-go-to-main"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Go to Main Login
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-2">
          <Clock className="h-6 w-6 text-primary" />
          <span className="text-xl font-bold">PunchPlex</span>
        </div>
        <ThemeToggle />
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Users className="h-6 w-6 text-primary" />
            </div>
            <CardTitle className="text-2xl font-bold" data-testid="text-company-name">
              {tenantInfo.name}
            </CardTitle>
            <CardDescription data-testid="text-login-description">
              Employee Clock In Portal
            </CardDescription>
          </CardHeader>
          <CardContent>
            {step === "username" ? (
              <Form {...usernameForm}>
                <form onSubmit={usernameForm.handleSubmit(handleUsernameSubmit)} className="space-y-4">
                  <FormField
                    control={usernameForm.control}
                    name="username"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Username</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Enter your username"
                            autoComplete="username"
                            {...field}
                            data-testid="input-employee-username"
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
                    data-testid="button-employee-continue"
                  >
                    {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Continue
                  </Button>
                </form>
              </Form>
            ) : (
              <div className="space-y-4">
                <div className="text-center mb-4">
                  <p className="text-sm text-muted-foreground">
                    Signing in as <span className="font-semibold">{username}</span>
                  </p>
                </div>

                {getAvailableMethods().length > 1 && (
                  <div className="flex gap-2 justify-center mb-4 flex-wrap">
                    {getAvailableMethods().map(({ method, label, icon: Icon }) => (
                      <Button
                        key={method}
                        variant={selectedMethod === method ? "default" : "outline"}
                        size="sm"
                        onClick={() => setSelectedMethod(method)}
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
                    value={employeePin}
                    onChange={setEmployeePin}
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
                        onClick={handleBiometricLogin}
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
                  onClick={handleBackToUsername}
                  data-testid="button-back-to-username"
                >
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Username
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      <footer className="py-4 text-center text-sm text-muted-foreground border-t">
        {tenantInfo.name} - Powered by PunchPlex
      </footer>
    </div>
  );
}
