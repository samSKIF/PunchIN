import { useState } from "react";
import { useLocation, useParams } from "wouter";
import { Clock, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/lib/auth-context";
import { apiRequest } from "@/lib/queryClient";
import { useQuery } from "@tanstack/react-query";
import { LoadingSpinner } from "@/components/loading-spinner";
import { startAuthentication } from "@simplewebauthn/browser";
import {
  CompanyCodeStep,
  EmployeeSelectionStep,
  AuthenticationStep,
  type TenantInfo,
  type AuthMethods,
  type AuthMethod,
  type EmployeeLoginForm,
} from "@/components/auth";

export default function EmployeeLoginPage() {
  const [, setLocation] = useLocation();
  const params = useParams<{ companyCode: string }>();
  const companyCode = params.companyCode?.toUpperCase() || "";
  const { toast } = useToast();
  const { login } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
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

  const handleLoginSuccess = (user: any) => {
    login(user);
    toast({
      title: "Welcome!",
      description: "You have successfully logged in.",
    });
    window.location.href = "/punch";
  };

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

  const handlePinSubmit = async (pin: string) => {
    setIsLoading(true);
    try {
      const response = await apiRequest("POST", "/api/auth/login/employee", {
        companyCode,
        username,
        pin,
      });
      const result = await response.json();
      handleLoginSuccess(result.user);
    } catch (error) {
      toast({
        title: "Login failed",
        description: "Invalid username or PIN. Please try again.",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  const handlePasswordSubmit = async (password: string) => {
    setIsLoading(true);
    try {
      const response = await apiRequest("POST", "/api/auth/login/employee-password", {
        companyCode,
        username,
        password,
      });
      const result = await response.json();
      handleLoginSuccess(result.user);
    } catch (error) {
      toast({
        title: "Login failed",
        description: "Invalid username or password. Please try again.",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  const handleBiometricSubmit = async () => {
    setIsBiometricLoading(true);
    try {
      const beginResponse = await apiRequest("POST", "/api/auth/webauthn/authenticate/begin", {
        companyCode,
        username,
      });
      const options = await beginResponse.json();
      const credential = await startAuthentication({ optionsJSON: options });
      const finishResponse = await apiRequest("POST", "/api/auth/webauthn/authenticate/finish", {
        credential,
        challengeToken: options.challengeToken,
      });
      const result = await finishResponse.json();
      handleLoginSuccess(result.user);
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
    setAuthMethods(null);
    setSelectedMethod(null);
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
      <CompanyCodeStep
        companyCode={companyCode}
        onGoToMain={() => setLocation("/")}
      />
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
              <EmployeeSelectionStep
                onSubmit={handleUsernameSubmit}
                isLoading={isLoading}
              />
            ) : (
              authMethods && selectedMethod && (
                <AuthenticationStep
                  username={username}
                  authMethods={authMethods}
                  selectedMethod={selectedMethod}
                  onMethodChange={setSelectedMethod}
                  onPinSubmit={handlePinSubmit}
                  onPasswordSubmit={handlePasswordSubmit}
                  onBiometricSubmit={handleBiometricSubmit}
                  onBack={handleBackToUsername}
                  isLoading={isLoading}
                  isBiometricLoading={isBiometricLoading}
                />
              )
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
