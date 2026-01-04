import { Clock, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";

interface CompanyCodeStepProps {
  companyCode: string;
  onGoToMain: () => void;
}

export function CompanyCodeStep({ companyCode, onGoToMain }: CompanyCodeStepProps) {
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
              onClick={onGoToMain}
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
