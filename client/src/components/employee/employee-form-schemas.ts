/**
 * Shared form schemas for employee management
 * @module components/employee/employee-form-schemas
 */
import { z } from "zod";

export const createEmployeeSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  role: z.enum(["employee", "manager"]),
  jobTitle: z.string().optional(),
  hiringDate: z.string().optional(),
  profilePictureUrl: z.string().optional(),
  identityDocumentType: z.enum(["PASSPORT", "NATIONAL_ID", "OTHER"]).optional(),
  identityDocumentNumber: z.string().optional(),
  identityDocumentUrl: z.string().optional(),
  managerViewScope: z.enum(["OWN_TEAM", "ALL_EMPLOYEES"]).optional(),
  maxWeeklyHours: z.coerce.number().min(1).max(168).optional(),
}).refine((data) => {
  if (data.role === "manager" && (!data.email || data.email === "")) {
    return false;
  }
  return true;
}, {
  message: "Email is required for Manager role",
  path: ["email"],
});

export type CreateEmployeeForm = z.infer<typeof createEmployeeSchema>;

export const editEmployeeSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  role: z.enum(["employee", "manager"]),
  jobTitle: z.string().optional(),
  hiringDate: z.string().optional(),
  profilePictureUrl: z.string().optional(),
  identityDocumentType: z.enum(["PASSPORT", "NATIONAL_ID", "OTHER"]).optional(),
  identityDocumentNumber: z.string().optional(),
  identityDocumentUrl: z.string().optional(),
  managerViewScope: z.enum(["OWN_TEAM", "ALL_EMPLOYEES"]).optional(),
  useCompanyWeeklyLimit: z.boolean().optional(),
  maxWeeklyHours: z.coerce.number().min(1).max(168).optional(),
  hourlyRate: z.coerce.number().min(0).optional().nullable(),
}).refine((data) => {
  if (data.role === "manager" && (!data.email || data.email === "")) {
    return false;
  }
  return true;
}, {
  message: "Email is required for Manager role",
  path: ["email"],
});

export type EditEmployeeForm = z.infer<typeof editEmployeeSchema>;
