import { useState } from "react";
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

interface CreateDomainModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateDomainModal({ isOpen, onClose }: CreateDomainModalProps) {
  const { toast } = useToast();
  
  const form = useForm<InsertDomain>({
    resolver: zodResolver(insertDomainSchema),
    defaultValues: {
      name: "",
      resellerId: "",
      netsapiensServer: "",
      sipPort: 5060,
      status: "active",
    },
  });

  const { data: resellers, isLoading: resellersLoading } = useQuery({
    queryKey: ["/api/resellers"],
    enabled: isOpen,
  });

  const createDomainMutation = useMutation({
    mutationFn: async (data: InsertDomain) => {
      const response = await apiRequest("POST", "/api/domains", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/domains"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "Domain created successfully with SIP trunk",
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
      toast({
        title: "Error",
        description: "Failed to create domain",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: InsertDomain) => {
    createDomainMutation.mutate(data);
  };

  const handleClose = () => {
    form.reset();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]" data-testid="modal-create-domain">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <span className="material-icons text-secondary">domain</span>
            <span>Create New Domain</span>
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Domain Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="demo.company.com"
                      {...field}
                      data-testid="input-domain-name"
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
                  <FormLabel>Reseller</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-reseller">
                        <SelectValue placeholder="Select Reseller" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {resellers?.map((reseller: any) => (
                        <SelectItem key={reseller.id} value={reseller.id}>
                          {reseller.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="netsapiensServer"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>NetSapiens Server</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="pbx.example.com"
                        {...field}
                        data-testid="input-netsapiens-server"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="sipPort"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>SIP Port</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        placeholder="5060"
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value))}
                        data-testid="input-sip-port"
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
                  <h4 className="text-sm font-medium text-primary">Auto-Configuration</h4>
                  <p className="text-sm text-blue-700 mt-1">
                    A SIP trunk will be automatically created for this domain with the NetSapiens server configuration.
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
                disabled={createDomainMutation.isPending}
                className="bg-secondary hover:bg-green-700 text-white"
                data-testid="button-submit-domain"
              >
                {createDomainMutation.isPending ? "Creating..." : "Create Domain"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
