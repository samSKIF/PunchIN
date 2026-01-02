import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Clock, Users, ArrowLeft } from "lucide-react";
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

const employeeLoginSchema = z.object({
  username: z.string().min(1, "Username is required"),
});

type EmployeeLoginForm = z.infer<typeof employeeLoginSchema>;

interface TenantInfo {
  id: string;
  name: string;
  companyCode: string;
}

export default function EmployeeLoginPage() {
  const [, setLocation] = useLocation();
  const params = useParams<{ companyCode: string }>();
  const companyCode = params.companyCode?.toUpperCase() || "";
  const { toast } = useToast();
  const { login } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [employeePin, setEmployeePin] = useState("");
  const [showPinPad, setShowPinPad] = useState(false);
  const [username, setUsername] = useState("");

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

  const form = useForm<EmployeeLoginForm>({
    resolver: zodResolver(employeeLoginSchema),
    defaultValues: {
      username: "",
    },
  });

  const handleUsernameSubmit = async (data: EmployeeLoginForm) => {
    setUsername(data.username);
    setShowPinPad(true);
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

  const handleBackToUsername = () => {
    setShowPinPad(false);
    setEmployeePin("");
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
            <span className="text-xl font-bold">WorkPunch</span>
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
          <span className="text-xl font-bold">WorkPunch</span>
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
            {!showPinPad ? (
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleUsernameSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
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
                    data-testid="button-employee-continue"
                  >
                    Continue to PIN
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
                <PinPad
                  value={employeePin}
                  onChange={setEmployeePin}
                  onSubmit={handlePinSubmit}
                  disabled={isLoading}
                />
                <Button
                  variant="ghost"
                  className="w-full mt-4"
                  onClick={handleBackToUsername}
                  data-testid="button-back-to-username"
                >
                  Back to Username
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      <footer className="py-4 text-center text-sm text-muted-foreground border-t">
        {tenantInfo.name} - Powered by WorkPunch
      </footer>
    </div>
  );
}
