import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertDomainSchema, type InsertDomain } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

interface Domain {
  id: string;
  name: string;
  resellerId: string;
  netsapiensDomainCode: string;
  status: string;
  reseller?: { name: string };
}

interface EditDomainModalProps {
  isOpen: boolean;
  onClose: () => void;
  domain: Domain | null;
}

export function EditDomainModal({ isOpen, onClose, domain }: EditDomainModalProps) {
  const { toast } = useToast();
  
  const form = useForm<InsertDomain>({
    resolver: zodResolver(insertDomainSchema),
    defaultValues: {
      name: "",
      resellerId: "",
      netsapiensDomainCode: "",
      status: "active",
    },
  });

  // Reset form when domain changes
  useEffect(() => {
    if (domain) {
      form.reset({
        name: domain.name,
        resellerId: domain.resellerId,
        netsapiensDomainCode: domain.netsapiensDomainCode,
        status: domain.status,
      });
    }
  }, [domain, form]);

  const { data: resellers = [], isLoading: resellersLoading } = useQuery<any[]>({
    queryKey: ["/api/resellers"],
    enabled: isOpen,
  });

  const updateDomainMutation = useMutation({
    mutationFn: async (data: InsertDomain) => {
      const response = await apiRequest(`/api/domains/${domain?.id}`, "PUT", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/domains"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "Domain updated successfully",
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
      
      console.error("Domain update error:", error);
      let errorMessage = "Failed to update domain";
      
      if (error.message.includes("foreign key constraint")) {
        errorMessage = "Please select a valid reseller";
      } else if (error.message.includes("unique constraint")) {
        errorMessage = "Domain name already exists";
      }
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: InsertDomain) => {
    // Validate required fields
    if (!data.name || !data.resellerId || !data.netsapiensDomainCode) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }
    
    updateDomainMutation.mutate(data);
  };

  const handleClose = () => {
    form.reset();
    onClose();
  };

  if (!domain) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]" data-testid="modal-edit-domain">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <span className="material-icons text-secondary">edit</span>
            <span>Edit Domain</span>
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Domain Name *</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="demo.company.com"
                      {...field}
                      data-testid="input-domain-name"
                      required
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="resellerId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reseller *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value} required>
                    <FormControl>
                      <SelectTrigger data-testid="select-reseller">
                        <SelectValue placeholder="Select Reseller" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {resellersLoading ? (
                        <div className="p-2 text-sm text-gray-500">Loading resellers...</div>
                      ) : resellers && resellers.length > 0 ? (
                        resellers && resellers.map((reseller: any) => (
                          <SelectItem key={reseller.id} value={reseller.id}>
                            {reseller.name}
                          </SelectItem>
                        ))
                      ) : (
                        <div className="p-2 text-sm text-gray-500">
                          No resellers available. Please create a reseller first.
                        </div>
                      )}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="netsapiensDomainCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>NetSapiens Domain Code *</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="DOMAIN123"
                      {...field}
                      data-testid="input-netsapiens-domain-code"
                      required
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
                        <SelectValue placeholder="Select Status" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="flex items-start space-x-3">
                <span className="material-icons text-primary mt-0.5">info</span>
                <div>
                  <h4 className="text-sm font-medium text-primary">Update Notice</h4>
                  <p className="text-sm text-blue-700 mt-1">
                    Changes will affect all associated WhatsApp accounts, NetSapiens accounts, and call routes.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                data-testid="button-cancel-domain"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={updateDomainMutation.isPending || resellersLoading || !resellers || resellers.length === 0}
                className="bg-secondary hover:bg-green-700 text-white"
                data-testid="button-submit-domain"
              >
                {updateDomainMutation.isPending ? "Updating..." : "Update Domain"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}