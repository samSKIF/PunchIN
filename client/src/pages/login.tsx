import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Clock, Shield, Users, Building } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { PinPad } from "@/components/pin-pad";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/lib/auth-context";
import { apiRequest } from "@/lib/queryClient";

const adminLoginSchema = z.object({
  companyCode: z.string().min(1, "Company code is required"),
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

const superAdminLoginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

const employeeLoginSchema = z.object({
  companyCode: z.string().min(1, "Company code is required"),
  username: z.string().min(1, "Username is required"),
});

type AdminLoginForm = z.infer<typeof adminLoginSchema>;
type SuperAdminLoginForm = z.infer<typeof superAdminLoginSchema>;
type EmployeeLoginForm = z.infer<typeof employeeLoginSchema>;

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { login } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [employeePin, setEmployeePin] = useState("");
  const [showPinPad, setShowPinPad] = useState(false);
  const [employeeData, setEmployeeData] = useState<{ companyCode: string; username: string }>({ companyCode: "", username: "" });
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const adminForm = useForm<AdminLoginForm>({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: {
      companyCode: "",
      username: "",
      password: "",
    },
  });

  const superAdminForm = useForm<SuperAdminLoginForm>({
    resolver: zodResolver(superAdminLoginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  const employeeForm = useForm<EmployeeLoginForm>({
    resolver: zodResolver(employeeLoginSchema),
    defaultValues: {
      companyCode: "",
      username: "",
    },
  });

  const handleAdminLogin = async (data: AdminLoginForm) => {
    setIsLoading(true);
    try {
      const response = await apiRequest("POST", "/api/auth/login/admin", data);
      const result = await response.json();
      login(result.user);
      toast({
        title: "Welcome back!",
        description: "You have successfully logged in.",
      });
      window.location.href = "/admin";
    } catch (error) {
      toast({
        title: "Login failed",
        description: "Invalid company code, username or password. Please try again.",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  const handleSuperAdminLogin = async (data: SuperAdminLoginForm) => {
    setIsLoading(true);
    try {
      const response = await apiRequest("POST", "/api/auth/login/super-admin", data);
      const result = await response.json();
      login(result.user);
      toast({
        title: "Welcome back!",
        description: "You have successfully logged in.",
      });
      window.location.href = "/super-admin";
    } catch (error) {
      toast({
        title: "Login failed",
        description: "Invalid username or password. Please try again.",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  const handleEmployeeUsernameSubmit = async (data: EmployeeLoginForm) => {
    setEmployeeData({ companyCode: data.companyCode, username: data.username });
    setShowPinPad(true);
  };

  const handleEmployeePinSubmit = async () => {
    setIsLoading(true);
    try {
      const response = await apiRequest("POST", "/api/auth/login/employee", {
        companyCode: employeeData.companyCode,
        username: employeeData.username,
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
        description: "Invalid company code, username or PIN. Please try again.",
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
            <CardTitle className="text-2xl font-bold" data-testid="text-login-title">
              Welcome to WorkPunch
            </CardTitle>
            <CardDescription data-testid="text-login-description">
              Sign in to manage your time tracking
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="admin" className="w-full">
              <TabsList className="grid w-full grid-cols-3 mb-6">
                <TabsTrigger value="admin" data-testid="tab-admin-login">
                  <Shield className="h-4 w-4 mr-2" />
                  Admin
                </TabsTrigger>
                <TabsTrigger value="employee" data-testid="tab-employee-login">
                  <Users className="h-4 w-4 mr-2" />
                  Employee
                </TabsTrigger>
                <TabsTrigger value="super" data-testid="tab-super-login">
                  <Building className="h-4 w-4 mr-2" />
                  Super
                </TabsTrigger>
              </TabsList>

              <TabsContent value="admin">
                <Form {...adminForm}>
                  <form onSubmit={adminForm.handleSubmit(handleAdminLogin)} className="space-y-4">
                    <FormField
                      control={adminForm.control}
                      name="companyCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Company Code</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Enter your company code"
                              {...field}
                              data-testid="input-admin-company-code"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={adminForm.control}
                      name="username"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Username</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Enter your username"
                              {...field}
                              data-testid="input-admin-username"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={adminForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Password</FormLabel>
                          <FormControl>
                            <Input
                              type="password"
                              placeholder="Enter your password"
                              {...field}
                              data-testid="input-admin-password"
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
                      data-testid="button-admin-login"
                    >
                      {isLoading ? "Signing in..." : "Sign In"}
                    </Button>
                  </form>
                </Form>
              </TabsContent>

              <TabsContent value="employee">
                {!showPinPad ? (
                  <Form {...employeeForm}>
                    <form onSubmit={employeeForm.handleSubmit(handleEmployeeUsernameSubmit)} className="space-y-4">
                      <FormField
                        control={employeeForm.control}
                        name="companyCode"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Company Code</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Enter your company code"
                                {...field}
                                data-testid="input-employee-company-code"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={employeeForm.control}
                        name="username"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Username</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Enter your username"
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
                        Signing in as <span className="font-semibold">{employeeData.username}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Company: {employeeData.companyCode}
                      </p>
                    </div>
                    <PinPad
                      value={employeePin}
                      onChange={setEmployeePin}
                      onSubmit={handleEmployeePinSubmit}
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
              </TabsContent>

              <TabsContent value="super">
                <Form {...superAdminForm}>
                  <form onSubmit={superAdminForm.handleSubmit(handleSuperAdminLogin)} className="space-y-4">
                    <FormField
                      control={superAdminForm.control}
                      name="username"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Username</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Enter super admin username"
                              {...field}
                              data-testid="input-super-username"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={superAdminForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Password</FormLabel>
                          <FormControl>
                            <Input
                              type="password"
                              placeholder="Enter password"
                              {...field}
                              data-testid="input-super-password"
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
                      data-testid="button-super-login"
                    >
                      {isLoading ? "Signing in..." : "Sign In as Super Admin"}
                    </Button>
                  </form>
                </Form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </main>

      <footer className="py-4 text-center text-sm text-muted-foreground border-t">
        WorkPunch SaaS - Time Tracking & HR Platform
      </footer>
    </div>
  );
}
