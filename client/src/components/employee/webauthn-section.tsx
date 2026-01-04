import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { startRegistration } from "@simplewebauthn/browser";
import { Fingerprint, Trash2, Shield, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface BiometricCredential {
  id: string;
  deviceName: string;
  deviceType: string;
  lastUsedAt: string | null;
  createdAt: string;
}

export function WebAuthnSection() {
  const { toast } = useToast();
  const [isEnrolling, setIsEnrolling] = useState(false);
  
  const { data: biometricCredentials, refetch: refetchCredentials } = useQuery<BiometricCredential[]>({
    queryKey: ["/api/auth/webauthn/credentials"],
  });

  const deleteCredentialMutation = useMutation({
    mutationFn: async (credentialId: string) => {
      await apiRequest("DELETE", `/api/auth/webauthn/credentials/${credentialId}`);
    },
    onSuccess: () => {
      refetchCredentials();
      toast({
        title: "Removed",
        description: "Biometric credential removed successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to remove credential.",
        variant: "destructive",
      });
    },
  });

  const detectDeviceName = () => {
    const ua = navigator.userAgent;
    if (/iPhone/.test(ua)) return "iPhone";
    if (/iPad/.test(ua)) return "iPad";
    if (/Macintosh/.test(ua)) return "Mac";
    if (/Android/.test(ua)) return "Android Device";
    if (/Windows/.test(ua)) return "Windows PC";
    return "Unknown Device";
  };

  const handleEnrollBiometric = async () => {
    setIsEnrolling(true);
    try {
      const beginResponse = await apiRequest("POST", "/api/auth/webauthn/register/begin", {});
      const options = await beginResponse.json();

      const credential = await startRegistration({ optionsJSON: options });

      const deviceName = detectDeviceName();
      await apiRequest("POST", "/api/auth/webauthn/register/finish", {
        credential,
        deviceName,
        challengeToken: options.challengeToken,
      });

      refetchCredentials();
      toast({
        title: "Success",
        description: "Biometric authentication enabled successfully.",
      });
    } catch (error: any) {
      console.error("Biometric enrollment error:", error);
      let message = "Failed to set up biometric authentication.";
      if (error.name === "NotAllowedError") {
        message = "Biometric enrollment was cancelled.";
      } else if (error.name === "SecurityError") {
        message = "Biometric authentication is not available on this device.";
      } else if (error.name === "InvalidStateError") {
        message = "This device is already registered.";
      }
      toast({
        title: "Enrollment failed",
        description: message,
        variant: "destructive",
      });
    }
    setIsEnrolling(false);
  };

  return (
    <div className="mb-6">
      <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
        <Shield className="h-5 w-5" />
        Security
      </h3>
      <Card>
        <CardContent className="py-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Fingerprint className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <p className="font-medium">Biometric Login</p>
              <p className="text-sm text-muted-foreground">
                Use Face ID or Touch ID to sign in
              </p>
            </div>
          </div>

          {biometricCredentials && biometricCredentials.length > 0 ? (
            <div className="space-y-2 mb-4">
              {biometricCredentials.map((cred) => (
                <div 
                  key={cred.id} 
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                  data-testid={`credential-${cred.id}`}
                >
                  <div className="flex items-center gap-2">
                    <Fingerprint className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{cred.deviceName}</p>
                      <p className="text-xs text-muted-foreground">
                        Added {new Date(cred.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => deleteCredentialMutation.mutate(cred.id)}
                    disabled={deleteCredentialMutation.isPending}
                    data-testid={`button-delete-credential-${cred.id}`}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground mb-4">
              No biometric credentials registered. Add one to sign in faster.
            </p>
          )}

          <Button
            variant="outline"
            className="w-full"
            onClick={handleEnrollBiometric}
            disabled={isEnrolling}
            data-testid="button-add-biometric"
          >
            {isEnrolling ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Fingerprint className="h-4 w-4 mr-2" />
            )}
            Add Biometric
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
