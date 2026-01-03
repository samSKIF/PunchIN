import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Clock, Shield, Users, Calendar, BarChart3, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/lib/auth-context";
import { apiRequest } from "@/lib/queryClient";

const adminLoginSchema = z.object({
  email: z.string().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

type AdminLoginForm = z.infer<typeof adminLoginSchema>;

const features = [
  { icon: Users, title: "Employee Management", description: "Manage your entire workforce from one place" },
  { icon: Calendar, title: "Smart Scheduling", description: "Drag-and-drop shift planning with skill matching" },
  { icon: BarChart3, title: "Real-time Analytics", description: "Track attendance, hours, and labor costs" },
];

export default function LoginPage() {
  const { toast } = useToast();
  const { login } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<AdminLoginForm>({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const handleLogin = async (data: AdminLoginForm) => {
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
        description: "Invalid email or password. Please try again.",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-primary relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary to-primary/80" />
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 left-20 w-72 h-72 bg-white rounded-full blur-3xl" />
          <div className="absolute bottom-20 right-20 w-96 h-96 bg-white rounded-full blur-3xl" />
        </div>
        
        <div className="relative z-10 flex flex-col justify-between p-12 text-primary-foreground w-full">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
              <Clock className="h-8 w-8" />
            </div>
            <span className="text-2xl font-bold">PunchPlex</span>
          </div>
          
          <div className="space-y-8">
            <div className="space-y-4">
              <h1 className="text-4xl font-bold leading-tight">
                Workforce Management<br />Made Simple
              </h1>
              <p className="text-lg text-primary-foreground/80 max-w-md">
                Streamline time tracking, scheduling, and HR operations for your entire organization.
              </p>
            </div>
            
            <div className="space-y-4">
              {features.map((feature, index) => (
                <div key={index} className="flex items-start gap-4 p-4 bg-white/10 rounded-lg backdrop-blur-sm">
                  <div className="p-2 bg-white/20 rounded-lg shrink-0">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{feature.title}</h3>
                    <p className="text-sm text-primary-foreground/70">{feature.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          <div className="flex items-center gap-2 text-sm text-primary-foreground/60">
            <CheckCircle2 className="h-4 w-4" />
            <span>Trusted by businesses worldwide</span>
          </div>
        </div>
      </div>

      {/* Right Panel - Login Form */}
      <div className="flex-1 flex flex-col">
        <header className="flex items-center justify-between p-6">
          <div className="flex items-center gap-2 lg:hidden">
            <Clock className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">PunchPlex</span>
          </div>
          <div className="lg:ml-auto">
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-md space-y-8">
            <div className="text-center space-y-2">
              <div className="mx-auto mb-6 w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center">
                <Shield className="h-7 w-7 text-primary" />
              </div>
              <h2 className="text-3xl font-bold tracking-tight" data-testid="text-login-title">
                Welcome back
              </h2>
              <p className="text-muted-foreground" data-testid="text-login-description">
                Sign in to your admin account to continue
              </p>
            </div>

            <Card className="border-0 shadow-lg">
              <CardContent className="pt-6">
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(handleLogin)} className="space-y-5">
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-medium">Email address</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              placeholder="you@company.com"
                              className="h-11"
                              {...field}
                              data-testid="input-admin-email"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex items-center justify-between">
                            <FormLabel className="text-sm font-medium">Password</FormLabel>
                            <button 
                              type="button"
                              className="text-xs text-muted-foreground hover:text-primary transition-colors"
                            >
                              Forgot password?
                            </button>
                          </div>
                          <FormControl>
                            <Input
                              type="password"
                              placeholder="Enter your password"
                              className="h-11"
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
                      className="w-full h-11 font-semibold"
                      disabled={isLoading}
                      data-testid="button-admin-login"
                    >
                      {isLoading ? "Signing in..." : "Sign in"}
                    </Button>
                  </form>
                </Form>
              </CardContent>
            </Card>

            <p className="text-center text-sm text-muted-foreground">
              Employee? <button className="text-primary hover:underline font-medium" onClick={() => window.location.href = "/punch"}>Clock in here</button>
            </p>
          </div>
        </main>

        <footer className="py-6 text-center text-xs text-muted-foreground">
          <p>PunchPlex SaaS - Time Tracking & HR Platform</p>
        </footer>
      </div>
    </div>
  );
}
