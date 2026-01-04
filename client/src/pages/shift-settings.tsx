import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { AdminLayout } from "@/components/admin-layout";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  ShiftRuleFormDialog,
  ShiftRulesList,
  type ShiftTemplateWithRequirements,
  type Location,
  type ShiftTemplateForm,
} from "@/components/shift-settings";

interface ShiftTemplatesResponse {
  templates: ShiftTemplateWithRequirements[];
  total: number;
}

export default function ShiftSettingsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ShiftTemplateWithRequirements | null>(null);
  
  const isAdmin = user?.role === "tenant_admin";

  const { data: templatesResponse, isLoading } = useQuery<ShiftTemplatesResponse>({
    queryKey: ["/api/shift-templates"],
  });
  
  const shiftTemplates = templatesResponse?.templates;

  const { data: locations } = useQuery<Location[]>({
    queryKey: ["/api/locations"],
  });

  const createTemplateMutation = useMutation({
    mutationFn: async (data: ShiftTemplateForm) => {
      const response = await apiRequest("POST", "/api/shift-templates", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shift-templates"] });
      handleCloseDialog();
      toast({ title: "Shift slot created", description: "The shift slot has been created successfully." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error?.message || "Failed to create shift slot.", variant: "destructive" });
    },
  });

  const updateTemplateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: ShiftTemplateForm }) => {
      const response = await apiRequest("PATCH", `/api/shift-templates/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shift-templates"] });
      handleCloseDialog();
      toast({ title: "Shift slot updated", description: "The shift slot has been updated successfully." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error?.message || "Failed to update shift slot.", variant: "destructive" });
    },
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/shift-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shift-templates"] });
      toast({ title: "Shift slot deleted", description: "The shift slot has been removed." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete shift slot.", variant: "destructive" });
    },
  });

  const handleEditTemplate = (template: ShiftTemplateWithRequirements) => {
    setEditingTemplate(template);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingTemplate(null);
  };

  const handleOpenDialog = () => {
    setEditingTemplate(null);
    setIsDialogOpen(true);
  };

  const handleSubmit = (data: ShiftTemplateForm) => {
    if (editingTemplate) {
      updateTemplateMutation.mutate({ id: editingTemplate.id, data });
    } else {
      createTemplateMutation.mutate(data);
    }
  };

  if (!isAdmin) {
    return (
      <AdminLayout pageTitle="Shift Settings">
        <div className="max-w-5xl mx-auto px-4 py-8">
          <Card className="p-6">
            <p className="text-muted-foreground">Only administrators can access shift settings.</p>
          </Card>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout pageTitle="Shift Settings">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center gap-4 mb-6">
          <div>
            <p className="text-muted-foreground">
              Define time slots for scheduling. {shiftTemplates?.length || 0} shift slot{(shiftTemplates?.length || 0) !== 1 ? "s" : ""} configured.
            </p>
          </div>
          <Button onClick={handleOpenDialog} data-testid="button-add-shift-template">
            <Plus className="h-4 w-4 mr-2" />Add Shift Slot
          </Button>
        </div>

        <ShiftRulesList
          templates={shiftTemplates}
          isLoading={isLoading}
          onEdit={handleEditTemplate}
          onDelete={(id) => deleteTemplateMutation.mutate(id)}
          onAddNew={handleOpenDialog}
        />

        <ShiftRuleFormDialog
          open={isDialogOpen}
          onOpenChange={(open) => { if (!open) handleCloseDialog(); else setIsDialogOpen(true); }}
          editingTemplate={editingTemplate}
          locations={locations}
          onSubmit={handleSubmit}
          isPending={createTemplateMutation.isPending || updateTemplateMutation.isPending}
        />
      </div>
    </AdminLayout>
  );
}
