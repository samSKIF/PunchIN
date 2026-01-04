import { useState, useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  User, Briefcase, Calendar, Tag, FileText, Upload, RefreshCw, Copy, Check, MapPin
} from "lucide-react";
import type { UserLocation, Location } from "@shared/schema";
import { LocationAssignmentsTab } from "./tabs/location-assignments-tab";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { editEmployeeSchema, type EditEmployeeForm } from "./employee-form-schemas";
import type { SafeEmployee } from "./employee-types";
import type { SkillRole } from "@shared/schema";

interface EditEmployeeDialogProps {
  employee: SafeEmployee;
  isOpen: boolean;
  onClose: () => void;
  skillRoles?: SkillRole[];
  employeeSkillRoles?: SkillRole[];
  tenantSettings?: { currency?: string; defaultWeeklyHoursLimit?: number };
}

export function EditEmployeeDialog({
  employee,
  isOpen,
  onClose,
  skillRoles,
  employeeSkillRoles,
  tenantSettings,
}: EditEmployeeDialogProps) {
  const { toast } = useToast();
  const [regeneratedPin, setRegeneratedPin] = useState<string | null>(null);
  const [copiedCredential, setCopiedCredential] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<Record<string, string>>({});
  const [editFormTab, setEditFormTab] = useState<string>("role");
  const [selectedEmployeeSkillRoles, setSelectedEmployeeSkillRoles] = useState<string[]>([]);
  const [selectedEmployeeLocations, setSelectedEmployeeLocations] = useState<string[]>([]);

  const { data: employeeLocations } = useQuery<Array<UserLocation & { location: Location }>>({
    queryKey: ["/api/employees", employee.id, "locations"],
    enabled: isOpen,
  });

  const editForm = useForm<EditEmployeeForm>({
    resolver: zodResolver(editEmployeeSchema),
    defaultValues: {
      fullName: "",
      username: "",
      email: "",
      phone: "",
      role: "employee",
      jobTitle: "",
      hiringDate: "",
      profilePictureUrl: "",
      identityDocumentType: undefined,
      identityDocumentNumber: "",
      identityDocumentUrl: "",
      managerViewScope: "OWN_TEAM",
      useCompanyWeeklyLimit: true,
      maxWeeklyHours: 40,
      hourlyRate: null,
    },
  });

  const watchedEditRole = useWatch({ control: editForm.control, name: "role" });
  const watchedUseCompanyWeeklyLimit = useWatch({ control: editForm.control, name: "useCompanyWeeklyLimit" });

  useEffect(() => {
    if (employee && isOpen) {
      editForm.reset({
        fullName: employee.fullName,
        username: employee.username,
        email: employee.email || "",
        phone: employee.phone || "",
        role: employee.role as "employee" | "manager",
        jobTitle: employee.jobTitle || "",
        hiringDate: employee.hiringDate ? new Date(employee.hiringDate).toISOString().split("T")[0] : "",
        profilePictureUrl: employee.profilePictureUrl || "",
        identityDocumentType: (employee.identityDocumentType || undefined) as "PASSPORT" | "NATIONAL_ID" | "OTHER" | undefined,
        identityDocumentNumber: employee.identityDocumentNumber || "",
        identityDocumentUrl: employee.identityDocumentUrl || "",
        managerViewScope: (employee.managerViewScope || "OWN_TEAM") as "OWN_TEAM" | "ALL_EMPLOYEES",
        useCompanyWeeklyLimit: employee.useCompanyWeeklyLimit ?? true,
        maxWeeklyHours: employee.maxWeeklyHours || 40,
        hourlyRate: employee.hourlyRate || null,
      });
      if (employeeSkillRoles) {
        setSelectedEmployeeSkillRoles(employeeSkillRoles.map(r => r.id));
      }
      if (employeeLocations) {
        setSelectedEmployeeLocations(employeeLocations.map(l => l.locationId));
      }
    }
  }, [employee, isOpen, employeeSkillRoles, employeeLocations, editForm]);

  const updateEmployeeMutation = useMutation({
    mutationFn: async (data: EditEmployeeForm & { id: string; skillRoleIds: string[]; locationIds: string[] }) => {
      const { id: empId, locationIds, ...updates } = data;
      const response = await apiRequest("PATCH", `/api/employees/${empId}`, updates);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to update employee");
      }
      const locationsResponse = await apiRequest("PUT", `/api/employees/${empId}/locations`, { locationIds });
      if (!locationsResponse.ok) {
        const errorData = await locationsResponse.json();
        throw new Error(errorData.error || "Failed to update employee locations");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      queryClient.invalidateQueries({ queryKey: ["/api/employees", employee.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/employees", employee.id, "locations"] });
      toast({ title: "Employee updated", description: "The employee information has been updated." });
      handleCloseDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to update employee.", variant: "destructive" });
    },
  });

  const regeneratePinMutation = useMutation({
    mutationFn: async (employeeId: string) => {
      const response = await apiRequest("PATCH", `/api/employees/${employeeId}`, { regeneratePin: true });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to regenerate PIN");
      }
      return response.json();
    },
    onSuccess: (data) => {
      if (data.generatedPin) {
        setRegeneratedPin(data.generatedPin);
        toast({ title: "PIN regenerated", description: "A new PIN has been generated for this employee." });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to regenerate PIN.", variant: "destructive" });
    },
  });

  const handleCloseDialog = () => {
    setRegeneratedPin(null);
    setCopiedCredential(false);
    setUploadedFiles({});
    setEditFormTab("role");
    editForm.reset();
    onClose();
  };

  const handleCopyCredential = () => {
    if (regeneratedPin) {
      navigator.clipboard.writeText(regeneratedPin);
      setCopiedCredential(true);
      setTimeout(() => setCopiedCredential(false), 2000);
    }
  };

  const handleFileUpload = async (file: File, fieldName: string) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("fieldName", fieldName);
    try {
      const response = await fetch("/api/upload", { method: "POST", body: formData });
      if (!response.ok) throw new Error("Upload failed");
      const data = await response.json();
      setUploadedFiles((prev) => ({ ...prev, [fieldName]: data.url }));
      editForm.setValue(fieldName as keyof EditEmployeeForm, data.url);
      toast({ title: "File uploaded", description: "The file has been uploaded successfully." });
    } catch {
      toast({ title: "Upload failed", description: "Failed to upload file.", variant: "destructive" });
    }
  };

  const handleSubmit = (data: EditEmployeeForm) => {
    if (data.role !== "manager" && skillRoles && skillRoles.length > 0 && selectedEmployeeSkillRoles.length === 0) {
      toast({ title: "Skills Required", description: "Employees must have at least one skill assigned.", variant: "destructive" });
      setEditFormTab("skills");
      return;
    }
    updateEmployeeMutation.mutate({
      ...data,
      id: employee.id,
      profilePictureUrl: uploadedFiles.profilePictureUrl || data.profilePictureUrl,
      identityDocumentUrl: uploadedFiles.identityDocumentUrl || data.identityDocumentUrl,
      skillRoleIds: selectedEmployeeSkillRoles,
      locationIds: selectedEmployeeLocations,
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleCloseDialog()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Employee</DialogTitle>
          <DialogDescription>Update employee information or regenerate their PIN.</DialogDescription>
        </DialogHeader>

        {regeneratedPin ? (
          <div className="space-y-4">
            <div className="text-center p-4 bg-accent rounded-lg">
              <p className="text-sm text-muted-foreground mb-2">New PIN for {employee.fullName}</p>
              <p className="text-4xl font-mono font-bold tracking-widest" data-testid="text-regenerated-pin">
                {regeneratedPin}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={handleCopyCredential} data-testid="button-copy-regenerated-pin">
                {copiedCredential ? <><Check className="h-4 w-4 mr-2" />Copied</> : <><Copy className="h-4 w-4 mr-2" />Copy PIN</>}
              </Button>
              <Button onClick={handleCloseDialog} data-testid="button-done-regenerated-pin">Done</Button>
            </div>
            <p className="text-xs text-muted-foreground text-center">Make sure to save this PIN. It will only be shown once.</p>
          </div>
        ) : (
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(handleSubmit)} className="space-y-4">
              <Tabs value={editFormTab} onValueChange={setEditFormTab} className="w-full">
                <TabsList className="grid w-full grid-cols-5 mb-4">
                  <TabsTrigger value="role" data-testid="tab-role"><Briefcase className="h-4 w-4 mr-2" />Role</TabsTrigger>
                  <TabsTrigger value="personal" data-testid="tab-personal"><User className="h-4 w-4 mr-2" />Personal</TabsTrigger>
                  <TabsTrigger value="skills" data-testid="tab-skills"><Tag className="h-4 w-4 mr-2" />Skills</TabsTrigger>
                  <TabsTrigger value="locations" data-testid="tab-locations"><MapPin className="h-4 w-4 mr-2" />Locations</TabsTrigger>
                  <TabsTrigger value="documents" data-testid="tab-documents"><FileText className="h-4 w-4 mr-2" />Documents</TabsTrigger>
                </TabsList>

                <TabsContent value="role" className="space-y-4 mt-0">
                  <FormField control={editForm.control} name="role" render={({ field }) => (
                    <FormItem>
                      <FormLabel>System Role</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger data-testid="select-edit-role"><SelectValue placeholder="Select role" /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="employee">Employee</SelectItem>
                          <SelectItem value="manager">Manager</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormDescription>Managers can view and manage employees</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )} />

                  {watchedEditRole === "manager" && (
                    <FormField control={editForm.control} name="managerViewScope" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Manager View Scope</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || "OWN_TEAM"}>
                          <FormControl><SelectTrigger data-testid="select-edit-viewscope"><SelectValue placeholder="Select scope" /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="OWN_TEAM">Own Team Only</SelectItem>
                            <SelectItem value="ALL_EMPLOYEES">All Employees</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormDescription>Controls which employees this manager can view</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )} />
                  )}

                  <FormField control={editForm.control} name="jobTitle" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Job Title</FormLabel>
                      <FormControl><Input placeholder="e.g., Software Engineer" {...field} data-testid="input-edit-jobtitle" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={editForm.control} name="hiringDate" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Hiring Date</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input type="date" className="pl-10" {...field} data-testid="input-edit-hiringdate" />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={editForm.control} name="hourlyRate" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Hourly Rate</FormLabel>
                      <FormControl>
                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground">{tenantSettings?.currency || "USD"}</span>
                          <Input type="number" min={0} step={0.01} placeholder="0.00" className="w-32" {...field} value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? null : parseFloat(e.target.value))} data-testid="input-edit-hourlyrate" />
                          <span className="text-sm text-muted-foreground">/hr</span>
                        </div>
                      </FormControl>
                      <FormDescription>Employee's hourly wage rate</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <div className="border-t pt-4 mt-4">
                    <h4 className="font-medium mb-3">Weekly Hours Limit</h4>
                    <div className="space-y-4">
                      <FormField control={editForm.control} name="useCompanyWeeklyLimit" render={({ field }) => (
                        <FormItem>
                          <div className="flex items-center gap-3">
                            <FormControl>
                              <Select onValueChange={(val) => field.onChange(val === "true")} value={field.value ? "true" : "false"}>
                                <SelectTrigger className="w-48" data-testid="select-weekly-hours-type"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="true">Use Company Default</SelectItem>
                                  <SelectItem value="false">Custom Limit</SelectItem>
                                </SelectContent>
                              </Select>
                            </FormControl>
                          </div>
                          <FormDescription>{field.value ? "Employee will use the company-wide weekly hours limit" : "Employee has a custom weekly hours limit"}</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )} />

                      {!watchedUseCompanyWeeklyLimit && (
                        <FormField control={editForm.control} name="maxWeeklyHours" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Custom Weekly Hours Limit</FormLabel>
                            <FormControl>
                              <div className="flex items-center gap-2">
                                <Input type="number" min={1} max={168} step={0.5} className="w-24" {...field} data-testid="input-custom-weekly-hours" />
                                <span className="text-sm text-muted-foreground">hours/week</span>
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                      )}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="personal" className="space-y-4 mt-0">
                  <FormField control={editForm.control} name="fullName" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl><Input placeholder="John Smith" {...field} data-testid="input-edit-fullname" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={editForm.control} name="username" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl><Input placeholder="jsmith" {...field} data-testid="input-edit-username" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={editForm.control} name="email" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email {watchedEditRole === "manager" ? "(Required)" : "(Optional)"}</FormLabel>
                      <FormControl><Input type="email" placeholder="john@example.com" {...field} data-testid="input-edit-email" /></FormControl>
                      {watchedEditRole === "manager" && <FormDescription>Email is required for manager login</FormDescription>}
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={editForm.control} name="phone" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone (Optional)</FormLabel>
                      <FormControl><Input placeholder="+1 555 123 4567" {...field} data-testid="input-edit-phone" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={editForm.control} name="profilePictureUrl" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Profile Picture</FormLabel>
                      <FormControl>
                        <div className="flex items-center gap-3">
                          {(uploadedFiles.profilePictureUrl || field.value) && (
                            <Avatar className="h-12 w-12">
                              <AvatarImage src={uploadedFiles.profilePictureUrl || field.value} />
                              <AvatarFallback>{employee.fullName.charAt(0)}</AvatarFallback>
                            </Avatar>
                          )}
                          <label className="flex-1">
                            <input type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) handleFileUpload(file, "profilePictureUrl"); }} />
                            <Button type="button" variant="outline" className="w-full" asChild>
                              <span><Upload className="h-4 w-4 mr-2" />{field.value ? "Change Picture" : "Upload Picture"}</span>
                            </Button>
                          </label>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </TabsContent>

                <TabsContent value="skills" className="space-y-4 mt-0">
                  {skillRoles && skillRoles.length > 0 ? (
                    <div>
                      <FormLabel>Skill Roles</FormLabel>
                      <FormDescription>{watchedEditRole === "manager" ? "Optionally assign skills to this manager" : "Assign at least one skill to this employee (required for scheduling)"}</FormDescription>
                      <div className="flex flex-wrap gap-2 mt-3">
                        {skillRoles.map((role) => {
                          const isSelected = selectedEmployeeSkillRoles.includes(role.id);
                          return (
                            <Badge key={role.id} variant={isSelected ? "default" : "outline"} className="cursor-pointer toggle-elevate" style={isSelected ? { backgroundColor: role.color || "#6366f1" } : undefined} onClick={() => setSelectedEmployeeSkillRoles(prev => isSelected ? prev.filter(id => id !== role.id) : [...prev, role.id])} data-testid={`badge-skill-role-${role.id}`}>
                              <Tag className="h-3 w-3 mr-1" />{role.name}
                            </Badge>
                          );
                        })}
                      </div>
                      {watchedEditRole !== "manager" && selectedEmployeeSkillRoles.length === 0 && (
                        <p className="text-sm text-destructive mt-2">Employees must have at least one skill assigned</p>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <Tag className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p className="font-medium">No skills configured</p>
                      <p className="text-sm">Create skill roles in Settings to assign them to employees</p>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="locations" className="space-y-4 mt-0">
                  <LocationAssignmentsTab
                    selectedLocationIds={selectedEmployeeLocations}
                    onLocationChange={setSelectedEmployeeLocations}
                  />
                </TabsContent>

                <TabsContent value="documents" className="space-y-4 mt-0">
                  <FormField control={editForm.control} name="identityDocumentType" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Document Type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ""}>
                        <FormControl><SelectTrigger data-testid="select-edit-id-type"><SelectValue placeholder="Select document type" /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="PASSPORT">Passport</SelectItem>
                          <SelectItem value="NATIONAL_ID">National ID</SelectItem>
                          <SelectItem value="OTHER">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={editForm.control} name="identityDocumentNumber" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Document Number</FormLabel>
                      <FormControl><Input placeholder="Enter document number" {...field} data-testid="input-edit-id-number" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={editForm.control} name="identityDocumentUrl" render={({ field }) => (
                    <FormItem>
                      <FormLabel>ID Document Scan</FormLabel>
                      <FormControl>
                        <div className="flex items-center gap-3">
                          {(uploadedFiles.identityDocumentUrl || field.value) && (
                            <span className="text-sm text-muted-foreground truncate max-w-[150px]">Document uploaded</span>
                          )}
                          <label className="flex-1">
                            <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) handleFileUpload(file, "identityDocumentUrl"); }} />
                            <Button type="button" variant="outline" className="w-full" asChild>
                              <span><Upload className="h-4 w-4 mr-2" />{field.value ? "Change Document" : "Upload Scan"}</span>
                            </Button>
                          </label>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </TabsContent>
              </Tabs>

              {employee.role === "employee" && (
                <div className="pt-2 border-t">
                  <Button type="button" variant="outline" className="w-full" onClick={() => regeneratePinMutation.mutate(employee.id)} disabled={regeneratePinMutation.isPending} data-testid="button-regenerate-pin">
                    <RefreshCw className={`h-4 w-4 mr-2 ${regeneratePinMutation.isPending ? "animate-spin" : ""}`} />Regenerate PIN
                  </Button>
                </div>
              )}

              <div className="flex gap-2 pt-4">
                <Button type="button" variant="outline" className="flex-1" onClick={handleCloseDialog}>Cancel</Button>
                <Button type="submit" className="flex-1" disabled={updateEmployeeMutation.isPending} data-testid="button-save-employee">
                  {updateEmployeeMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
