import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertNetsapiensAccountSchema, insertNetsapiensEntitySchema, type InsertNetsapiensAccount, type InsertNetsapiensEntity } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

interface CreateNetsapiensModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type FormData = {
  domainId: string;
  apiUrl: string;
  clientId: string;
  clientSecret: string;
  username: string;
  entityType: string;
  entityName: string;
  entityId: string;
  email?: string;
  phoneNumber?: string;
};

export function CreateNetsapiensModal({ isOpen, onClose }: CreateNetsapiensModalProps) {
  const { toast } = useToast();
  
  const form = useForm<FormData>({
    defaultValues: {
      domainId: "",
      apiUrl: "",
      clientId: "",
      clientSecret: "",
      username: "",
      entityType: "user",
      entityName: "",
      entityId: "",
      email: "",
      phoneNumber: "",
    },
  });

  const { data: domains, isLoading: domainsLoading } = useQuery({
    queryKey: ["/api/domains"],
    enabled: isOpen,
  });

  const entityType = form.watch("entityType");

  const createNetsapiensMutation = useMutation({
    mutationFn: async (data: FormData) => {
      // First create the NetSapiens account
      const accountData: InsertNetsapiensAccount = {
        domainId: data.domainId,
        apiUrl: data.apiUrl,
        clientId: data.clientId,
        clientSecret: data.clientSecret,
        username: data.username,
        status: "active",
      };

      const accountResponse = await apiRequest("POST", "/api/netsapiens-accounts", accountData);
      const account = await accountResponse.json();

      // Then create the entity
      const entityData: InsertNetsapiensEntity = {
        accountId: account.id,
        entityType: data.entityType as "user" | "auto_attendant" | "call_queue",
        entityId: data.entityId,
        name: data.entityName,
        email: data.email || undefined,
        phoneNumber: data.phoneNumber || undefined,
        status: "active",
      };

      const entityResponse = await apiRequest("POST", "/api/netsapiens-entities", entityData);
      return entityResponse.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/netsapiens-accounts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/netsapiens-entities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "NetSapiens account and entity created successfully",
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
        description: "Failed to create NetSapiens account",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FormData) => {
    createNetsapiensMutation.mutate(data);
  };

  const handleClose = () => {
    form.reset();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[700px]" data-testid="modal-create-netsapiens">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <span className="material-icons text-primary">phone</span>
            <span>Add NetSapiens Entity</span>
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="domainId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Domain</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-netsapiens-domain">
                        <SelectValue placeholder="Select Domain" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {domains?.map((domain: any) => (
                        <SelectItem key={domain.id} value={domain.id}>
                          {domain.name}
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
                name="apiUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>NetSapiens API URL</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="https://api.netsapiens.com"
                        {...field}
                        data-testid="input-api-url"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Username</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="NetSapiens username"
                        {...field}
                        data-testid="input-username"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="clientId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Client ID</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="NetSapiens client ID"
                        {...field}
                        data-testid="input-client-id"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="clientSecret"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Client Secret</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder="NetSapiens client secret"
                        {...field}
                        data-testid="input-client-secret"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="border-t pt-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Entity Configuration</h3>
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="entityType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Entity Type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-entity-type">
                            <SelectValue placeholder="Select Entity Type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="user">User</SelectItem>
                          <SelectItem value="auto_attendant">Auto Attendant</SelectItem>
                          <SelectItem value="call_queue">Call Queue</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="entityId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Entity ID</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="NetSapiens entity ID"
                          {...field}
                          data-testid="input-entity-id"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4 mt-4">
                <FormField
                  control={form.control}
                  name="entityName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Entity Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder={
                            entityType === "user" ? "User Name" :
                            entityType === "auto_attendant" ? "Auto Attendant Name" :
                            "Call Queue Name"
                          }
                          {...field}
                          data-testid="input-entity-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {entityType === "user" && (
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email (Optional)</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="user@domain.com"
                            {...field}
                            data-testid="input-entity-email"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>

              <FormField
                control={form.control}
                name="phoneNumber"
                render={({ field }) => (
                  <FormItem className="mt-4">
                    <FormLabel>Phone Number (Optional)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="+1-555-0123"
                        {...field}
                        data-testid="input-entity-phone"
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
                  <h4 className="text-sm font-medium text-primary">NetSapiens Integration</h4>
                  <p className="text-sm text-blue-700 mt-1">
                    This will create a NetSapiens account connection and add the specified entity. Make sure your API credentials are valid.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                data-testid="button-cancel-netsapiens"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createNetsapiensMutation.isPending}
                className="bg-primary hover:bg-blue-700 text-white"
                data-testid="button-submit-netsapiens"
              >
                {createNetsapiensMutation.isPending ? "Creating..." : "Add NetSapiens Entity"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
