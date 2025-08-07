import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertWhatsappAccountSchema, insertWhatsappNumberSchema, type InsertWhatsappAccount, type InsertWhatsappNumber } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

interface CreateWhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type FormData = {
  domainId: string;
  businessName: string;
  apiKey: string;
  webhookUrl: string;
  phoneNumber: string;
  displayName: string;
};

export function CreateWhatsAppModal({ isOpen, onClose }: CreateWhatsAppModalProps) {
  const { toast } = useToast();
  
  const form = useForm<FormData>({
    defaultValues: {
      domainId: "",
      businessName: "",
      apiKey: "",
      webhookUrl: "",
      phoneNumber: "",
      displayName: "",
    },
  });

  const { data: domains, isLoading: domainsLoading } = useQuery({
    queryKey: ["/api/domains"],
    enabled: isOpen,
  });

  const createWhatsAppMutation = useMutation({
    mutationFn: async (data: FormData) => {
      // First create the WhatsApp account
      const accountData: InsertWhatsappAccount = {
        domainId: data.domainId,
        businessName: data.businessName,
        apiKey: data.apiKey,
        webhookUrl: data.webhookUrl || undefined,
        status: "active",
      };

      const accountResponse = await apiRequest("POST", "/api/whatsapp-accounts", accountData);
      const account = await accountResponse.json();

      // Then create the phone number
      const numberData: InsertWhatsappNumber = {
        accountId: account.id,
        phoneNumber: data.phoneNumber,
        displayName: data.displayName || undefined,
        status: "active",
      };

      const numberResponse = await apiRequest("POST", "/api/whatsapp-numbers", numberData);
      return numberResponse.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp-accounts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp-numbers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "WhatsApp Business account and phone number created successfully",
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
        description: "Failed to create WhatsApp Business account",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FormData) => {
    createWhatsAppMutation.mutate(data);
  };

  const handleClose = () => {
    form.reset();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]" data-testid="modal-create-whatsapp">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <span className="material-icons text-green-600">chat</span>
            <span>Add WhatsApp Business Number</span>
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
                      <SelectTrigger data-testid="select-whatsapp-domain">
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
                name="businessName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Enter business name"
                        {...field}
                        data-testid="input-business-name"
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
                    <FormLabel>Phone Number</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="+1-555-0123"
                        {...field}
                        data-testid="input-phone-number"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="displayName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Display Name (Optional)</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter display name"
                      {...field}
                      data-testid="input-display-name"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="apiKey"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>WhatsApp API Key</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      placeholder="Enter WhatsApp Business API key"
                      {...field}
                      data-testid="input-api-key"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="webhookUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Webhook URL (Optional)</FormLabel>
                  <FormControl>
                    <Input
                      type="url"
                      placeholder="https://your-webhook-url.com"
                      {...field}
                      data-testid="input-webhook-url"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="bg-green-50 p-4 rounded-lg">
              <div className="flex items-start space-x-3">
                <span className="material-icons text-green-600 mt-0.5">info</span>
                <div>
                  <h4 className="text-sm font-medium text-green-800">WhatsApp Business Setup</h4>
                  <p className="text-sm text-green-700 mt-1">
                    This will create a WhatsApp Business account and add the phone number. Make sure your API key is valid and the number is verified.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                data-testid="button-cancel-whatsapp"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createWhatsAppMutation.isPending}
                className="bg-green-600 hover:bg-green-700 text-white"
                data-testid="button-submit-whatsapp"
              >
                {createWhatsAppMutation.isPending ? "Creating..." : "Add WhatsApp Number"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
