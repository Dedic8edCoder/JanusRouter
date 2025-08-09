import { useQuery, useMutation } from "@tanstack/react-query";
import React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const editNetsapiensEntitySchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email().optional().or(z.literal("")),
  phoneNumber: z.string().optional().or(z.literal("")),
  status: z.enum(["active", "inactive"]),
});

type EditNetsapiensEntityForm = z.infer<typeof editNetsapiensEntitySchema>;

interface EditNetsapiensModalProps {
  isOpen: boolean;
  onClose: () => void;
  entity: any;
}

export function EditNetsapiensModal({ isOpen, onClose, entity }: EditNetsapiensModalProps) {
  const { toast } = useToast();

  const form = useForm<EditNetsapiensEntityForm>({
    resolver: zodResolver(editNetsapiensEntitySchema),
    defaultValues: {
      name: "",
      email: "",
      phoneNumber: "",
      status: "active",
    },
  });

  // Update form values when entity changes
  React.useEffect(() => {
    if (entity && isOpen) {
      form.reset({
        name: entity.name || "",
        email: entity.email || "",
        phoneNumber: entity.phoneNumber || "",
        status: entity.status || "active",
      });
    }
  }, [entity, isOpen, form]);

  const updateEntityMutation = useMutation({
    mutationFn: async (data: EditNetsapiensEntityForm) => {
      const updateData = {
        ...data,
        email: data.email || null,
        phoneNumber: data.phoneNumber || null,
      };
      await apiRequest("PUT", `/api/netsapiens-entities/${entity.id}`, updateData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/netsapiens-entities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "NetSapiens entity updated successfully",
      });
      onClose();
      form.reset();
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to update NetSapiens entity",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: EditNetsapiensEntityForm) => {
    updateEntityMutation.mutate(data);
  };

  const handleClose = () => {
    form.reset();
    onClose();
  };

  if (!entity) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]" data-testid="modal-edit-netsapiens">
        <DialogHeader>
          <DialogTitle>Edit NetSapiens Entity</DialogTitle>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Read-only fields */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700">Entity Type</label>
                <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm text-gray-600">
                  {entity?.entityType?.replace('_', ' ') || 'N/A'}
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Entity ID</label>
                <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm text-gray-600">
                  {entity?.entityId || 'N/A'}
                </div>
              </div>
            </div>

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Entity name" 
                      {...field}
                      data-testid="input-name"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email (Optional)</FormLabel>
                  <FormControl>
                    <Input 
                      type="email"
                      placeholder="email@example.com" 
                      {...field}
                      data-testid="input-email"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="phoneNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone Number (Optional)</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="+1234567890" 
                      {...field}
                      data-testid="input-phone"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-status">
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end space-x-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={updateEntityMutation.isPending}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={updateEntityMutation.isPending}
                data-testid="button-update"
              >
                {updateEntityMutation.isPending ? "Updating..." : "Update Entity"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}