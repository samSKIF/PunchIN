import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import {
  Users, UserCog, Calendar, Tag, FileText, Upload, Copy, Check, Clock
} from "lucide-react";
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
import { createEmployeeSchema, type CreateEmployeeForm } from "./employee-form-schemas";
import type { SkillRole } from "@shared/schema";

interface CreateEmployeeDialogProps {
  isOpen: boolean;
  onClose: () => void;
  skillRoles?: SkillRole[];
}

export function CreateEmployeeDialog({
  isOpen,
  onClose,
  skillRoles,
}: CreateEmployeeDialogProps) {
  const { toast } = useToast();
  const [newEmployeePin, setNewEmployeePin] = useState<string | null>(null);
  const [newManagerPassword, setNewManagerPassword] = useState<string | null>(null);
  const [copiedCredential, setCopiedCredential] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<Record<string, string>>({});
  const [formTab, setFormTab] = useState<string>("role");
  const [selectedSkillRoles, setSelectedSkillRoles] = useState<string[]>([]);

  const form = useForm<CreateEmployeeForm>({
    resolver: zodResolver(createEmployeeSchema),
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
      maxWeeklyHours: 40,
    },
  });

  const watchedRole = useWatch({ control: form.control, name: "role" });

  const createEmployeeMutation = useMutation({
    mutationFn: async (data: CreateEmployeeForm & { skillRoleIds?: string[] }) => {
      const response = await apiRequest("POST", "/api/employees", data);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to create employee");
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      if (data.defaultPassword) {
        setNewManagerPassword(data.defaultPassword);
        setNewEmployeePin(null);
      } else {
        setNewEmployeePin(data.generatedPin);
        setNewManagerPassword(null);
      }
      toast({
        title: data.defaultPassword ? "Manager created" : "Employee created",
        description: data.message || "The new account has been added successfully.",
      });
      form.reset();
      setSelectedSkillRoles([]);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create employee. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleCloseDialog = () => {
    setNewEmployeePin(null);
    setNewManagerPassword(null);
    setCopiedCredential(false);
    setUploadedFiles({});
    setFormTab("role");
    setSelectedSkillRoles([]);
    form.reset();
    onClose();
  };

  const handleCopyCredential = async () => {
    const credential = newManagerPassword || newEmployeePin;
    if (credential) {
      await navigator.clipboard.writeText(credential);
      setCopiedCredential(true);
      setTimeout(() => setCopiedCredential(false), 2000);
    }
  };

  const handleFileUpload = async (file: File, fieldName: string) => {
    try {
      const response = await fetch("/api/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          size: file.size,
          contentType: file.type || "application/octet-stream",
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to get upload URL");
      }

      const { uploadURL, objectPath } = await response.json();

      const uploadResponse = await fetch(uploadURL, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "application/octet-stream" },
      });

      if (!uploadResponse.ok) {
        throw new Error("Failed to upload file");
      }

      form.setValue(fieldName as keyof CreateEmployeeForm, objectPath);
      setUploadedFiles(prev => ({ ...prev, [fieldName]: objectPath }));
      toast({
        title: "File uploaded",
        description: `${file.name} has been uploaded successfully.`,
      });
    } catch (error) {
      console.error("Upload error:", error);
      toast({
        title: "Upload failed",
        description: "Failed to upload file. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleSubmit = (data: CreateEmployeeForm) => {
    if (data.role !== "manager" && skillRoles && skillRoles.length > 0 && selectedSkillRoles.length === 0) {
      toast({
        title: "Skills Required",
        description: "Employees must have at least one skill assigned.",
        variant: "destructive",
      });
      setFormTab("skills");
      return;
    }
    createEmployeeMutation.mutate({
      ...data,
      profilePictureUrl: uploadedFiles.profilePictureUrl || data.profilePictureUrl,
      identityDocumentUrl: uploadedFiles.identityDocumentUrl || data.identityDocumentUrl,
      skillRoleIds: selectedSkillRoles,
    });
  };

  const isManager = watchedRole === "manager";

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleCloseDialog()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Employee</DialogTitle>
          <DialogDescription>Create a new employee or manager account.</DialogDescription>
        </DialogHeader>

        {(newEmployeePin || newManagerPassword) ? (
          <div className="space-y-4">
            <div className="text-center p-4 bg-accent rounded-lg">
              <p className="text-sm text-muted-foreground mb-2">
                {newManagerPassword ? "Default password" : "Generated PIN"}
              </p>
              <p className="text-4xl font-mono font-bold tracking-widest" data-testid="text-generated-credential">
                {newManagerPassword || newEmployeePin}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={handleCopyCredential} data-testid="button-copy-credential">
                {copiedCredential ? <><Check className="h-4 w-4 mr-2" />Copied</> : <><Copy className="h-4 w-4 mr-2" />Copy</>}
              </Button>
              <Button onClick={handleCloseDialog} data-testid="button-done-credential">Done</Button>
            </div>
            <p className="text-xs text-muted-foreground text-center">
              Make sure to save this {newManagerPassword ? "password" : "PIN"}. It will only be shown once.
            </p>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <Tabs value={formTab} onValueChange={setFormTab} className="w-full">
                <TabsList className="grid w-full grid-cols-4 mb-4">
                  <TabsTrigger value="role" data-testid="tab-role"><UserCog className="h-4 w-4 mr-2" />Role</TabsTrigger>
                  <TabsTrigger value="personal" data-testid="tab-personal"><Users className="h-4 w-4 mr-2" />Personal</TabsTrigger>
                  <TabsTrigger value="skills" data-testid="tab-skills"><Tag className="h-4 w-4 mr-2" />Skills</TabsTrigger>
                  <TabsTrigger value="documents" data-testid="tab-documents"><FileText className="h-4 w-4 mr-2" />Documents</TabsTrigger>
                </TabsList>

                <TabsContent value="role" className="space-y-4 mt-0">
                  <FormField control={form.control} name="role" render={({ field }) => (
                    <FormItem>
                      <FormLabel>System Role</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger data-testid="select-employee-role"><SelectValue placeholder="Select role" /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="employee"><div className="flex items-center gap-2"><Users className="h-4 w-4" /><span>Employee</span></div></SelectItem>
                          <SelectItem value="manager"><div className="flex items-center gap-2"><UserCog className="h-4 w-4" /><span>Manager</span></div></SelectItem>
                        </SelectContent>
                      </Select>
                      <FormDescription>Managers can view and manage employees</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )} />

                  {isManager && (
                    <FormField control={form.control} name="managerViewScope" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Manager View Scope</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || "OWN_TEAM"}>
                          <FormControl><SelectTrigger data-testid="select-view-scope"><SelectValue placeholder="Select scope" /></SelectTrigger></FormControl>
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

                  <FormField control={form.control} name="jobTitle" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Job Title</FormLabel>
                      <FormControl><Input placeholder="e.g., Software Engineer" {...field} data-testid="input-job-title" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="hiringDate" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Hiring Date</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input type="date" className="pl-10" {...field} data-testid="input-hiring-date" />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="maxWeeklyHours" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Max Weekly Hours</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input type="number" min={1} max={168} className="pl-10" {...field} data-testid="input-max-weekly-hours" />
                        </div>
                      </FormControl>
                      <FormDescription>Maximum hours this employee can work per week</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )} />
                </TabsContent>

                <TabsContent value="personal" className="space-y-4 mt-0">
                  <FormField control={form.control} name="fullName" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl><Input placeholder="John Smith" {...field} data-testid="input-employee-fullname" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="username" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl><Input placeholder="jsmith" {...field} data-testid="input-employee-username" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="email" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email {isManager ? "(Required)" : "(Optional)"}</FormLabel>
                      <FormControl><Input type="email" placeholder="john@example.com" {...field} data-testid="input-employee-email" /></FormControl>
                      {isManager && <FormDescription>Email is required for manager login</FormDescription>}
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="phone" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone (Optional)</FormLabel>
                      <FormControl><Input placeholder="+1 555 123 4567" {...field} data-testid="input-employee-phone" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="profilePictureUrl" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Profile Picture</FormLabel>
                      <FormControl>
                        <div className="flex items-center gap-3">
                          {(uploadedFiles.profilePictureUrl || field.value) && (
                            <Avatar className="h-12 w-12">
                              <AvatarImage src={uploadedFiles.profilePictureUrl || field.value} />
                              <AvatarFallback>?</AvatarFallback>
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
                      <FormDescription>{isManager ? "Optionally assign skills to this manager" : "Assign at least one skill to this employee (required for scheduling)"}</FormDescription>
                      <div className="flex flex-wrap gap-2 mt-3">
                        {skillRoles.map((role) => {
                          const isSelected = selectedSkillRoles.includes(role.id);
                          return (
                            <Badge key={role.id} variant={isSelected ? "default" : "outline"} className="cursor-pointer toggle-elevate" style={isSelected ? { backgroundColor: role.color || "#6366f1" } : undefined} onClick={() => setSelectedSkillRoles(prev => isSelected ? prev.filter(id => id !== role.id) : [...prev, role.id])} data-testid={`badge-skill-role-${role.id}`}>
                              <Tag className="h-3 w-3 mr-1" />{role.name}
                            </Badge>
                          );
                        })}
                      </div>
                      {!isManager && selectedSkillRoles.length === 0 && (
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

                <TabsContent value="documents" className="space-y-4 mt-0">
                  <FormField control={form.control} name="identityDocumentType" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Document Type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ""}>
                        <FormControl><SelectTrigger data-testid="select-id-type"><SelectValue placeholder="Select document type" /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="PASSPORT">Passport</SelectItem>
                          <SelectItem value="NATIONAL_ID">National ID</SelectItem>
                          <SelectItem value="OTHER">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="identityDocumentNumber" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Document Number</FormLabel>
                      <FormControl><Input placeholder="Enter document number" {...field} data-testid="input-id-number" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="identityDocumentUrl" render={({ field }) => (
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

              <div className="flex gap-2 pt-2 border-t">
                <Button type="button" variant="outline" className="flex-1" onClick={handleCloseDialog} data-testid="button-cancel-create">
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={createEmployeeMutation.isPending} data-testid="button-create-employee">
                  {createEmployeeMutation.isPending ? "Creating..." : "Create Employee"}
                </Button>
              </div>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
