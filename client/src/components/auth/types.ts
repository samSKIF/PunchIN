import { z } from "zod";

export const employeeLoginSchema = z.object({
  username: z.string().min(1, "Username is required"),
});

export const passwordLoginSchema = z.object({
  password: z.string().min(1, "Password is required"),
});

export type EmployeeLoginForm = z.infer<typeof employeeLoginSchema>;
export type PasswordLoginForm = z.infer<typeof passwordLoginSchema>;

export type AuthMethod = "pin" | "password" | "biometric";

export interface TenantInfo {
  id: string;
  name: string;
  companyCode: string;
}

export interface AuthMethods {
  hasPin: boolean;
  hasPassword: boolean;
  hasWebauthn: boolean;
}
