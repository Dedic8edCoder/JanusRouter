import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertResellerSchema, type InsertReseller } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

interface Reseller {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  netsapiensApiUrl?: string;
  netsapiensToken?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface EditResellerModalProps {
  isOpen: boolean;
  onClose: () => void;
  reseller: Reseller | null;
}

export function EditResellerModal({ isOpen, onClose, reseller }: EditResellerModalProps) {
  const { toast } = useToast();
  
  const form = useForm<InsertReseller>({
    resolver: zodResolver(insertResellerSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      address: "",
      netsapiensApiUrl: "",
      netsapiensToken: "",
    },
  });

  // Reset form when reseller changes
  useEffect(() => {
    if (reseller) {
      form.reset({
        name: reseller.name,
        email: reseller.email,
        phone: reseller.phone || "",
        address: reseller.address || "",
        netsapiensApiUrl: reseller.netsapiensApiUrl || "",
        netsapiensToken: reseller.netsapiensToken || "",
      });
    }
  }, [reseller, form]);

  const updateResellerMutation = useMutation({
    mutationFn: async (data: InsertReseller) => {
      const response = await apiRequest("PUT", `/api/resellers/${reseller?.id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/resellers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "Reseller updated successfully",
      });
      form.reset();
      onClose();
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
      
      console.error("Reseller update error:", error);
      let errorMessage = "Failed to update reseller";
      
      if (error.message.includes("unique constraint")) {
        errorMessage = "Email address already exists";
      }
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: InsertReseller) => {
    // Validate required fields
    if (!data.name || !data.email) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }
    
    updateResellerMutation.mutate(data);
  };

  const handleClose = () => {
    form.reset();
    onClose();
  };

  if (!reseller) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]" data-testid="modal-edit-reseller">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <span className="material-icons text-primary">edit</span>
            <span>Edit Reseller</span>
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company Name *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Enter company name"
                        {...field}
                        data-testid="input-reseller-name"
                        required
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
                    <FormLabel>Email *</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="Enter email address"
                        {...field}
                        data-testid="input-reseller-email"
                        required
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone (Optional)</FormLabel>
                  <FormControl>
                    <Input
                      type="tel"
                      placeholder="Enter phone number"
                      {...field}
                      value={field.value || ""}
                      data-testid="input-reseller-phone"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Enter company address"
                      rows={3}
                      {...field}
                      value={field.value || ""}
                      data-testid="input-reseller-address"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 gap-4">
              <FormField
                control={form.control}
                name="netsapiensApiUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>NetSapiens API URL (Optional)</FormLabel>
                    <FormControl>
                      <Input
                        type="url"
                        placeholder="https://api.netsapiens.com"
                        {...field}
                        value={field.value || ""}
                        data-testid="input-netsapiens-api-url"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="netsapiensToken"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>NetSapiens API Token (Optional)</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder="Enter NetSapiens API token"
                        {...field}
                        value={field.value || ""}
                        data-testid="input-netsapiens-token"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="flex items-start space-x-3">
                <span className="material-icons text-primary mt-0.5">info</span>
                <div>
                  <h4 className="text-sm font-medium text-primary">Update Notice</h4>
                  <p className="text-sm text-blue-700 mt-1">
                    Changes will affect all associated domains and their services.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                data-testid="button-cancel-reseller"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={updateResellerMutation.isPending}
                className="bg-primary hover:bg-blue-700 text-white"
                data-testid="button-submit-reseller"
              >
                {updateResellerMutation.isPending ? "Updating..." : "Update Reseller"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}