import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/loading-spinner";

interface SaveButtonProps {
  hasChanges: boolean;
  isPending: boolean;
  onSave: () => void;
  testId: string;
}

export function SaveButton({ hasChanges, isPending, onSave, testId }: SaveButtonProps) {
  return (
    <div className="flex justify-end pt-4">
      <Button
        onClick={onSave}
        disabled={!hasChanges || isPending}
        data-testid={testId}
      >
        {isPending ? (
          <LoadingSpinner className="h-4 w-4 mr-2" />
        ) : (
          <Save className="h-4 w-4 mr-2" />
        )}
        Save Changes
      </Button>
    </div>
  );
}
