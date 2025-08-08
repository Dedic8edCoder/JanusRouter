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
  businessId: string;
  apiKey: string;
  webhookUrl: string;
  phoneNumber: string;
  displayName: string;
};

export function CreateWhatsAppModal({ isOpen, onClose }: CreateWhatsAppModalProps) {
  const { toast } = useToast();
  const [isGeneratingWebhook, setIsGeneratingWebhook] = useState(false);
  const [isTestingAPI, setIsTestingAPI] = useState(false);
  
  const form = useForm<FormData>({
    defaultValues: {
      domainId: "",
      businessName: "",
      businessId: "",
      apiKey: "",
      webhookUrl: "",
      phoneNumber: "",
      displayName: "",
    },
  });

  const { data: domains = [], isLoading: domainsLoading } = useQuery<any[]>({
    queryKey: ["/api/domains"],
    enabled: isOpen,
  });

  const createWhatsAppMutation = useMutation({
    mutationFn: async (data: FormData) => {
      // First create the WhatsApp account
      const accountData: InsertWhatsappAccount = {
        domainId: data.domainId,
        businessName: data.businessName,
        businessId: data.businessId,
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
      console.error("WhatsApp account creation error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to create WhatsApp Business account",
        variant: "destructive",
      });
    },
  });

  const generateWebhookUrl = () => {
    setIsGeneratingWebhook(true);
    // Generate a unique webhook URL using domain and timestamp
    const selectedDomain = domains?.find((d: any) => d.id === form.getValues('domainId'));
    if (!selectedDomain) {
      toast({
        title: "Error",
        description: "Please select a domain first",
        variant: "destructive",
      });
      setIsGeneratingWebhook(false);
      return;
    }
    
    // Generate a secure random token for the webhook
    const webhookToken = crypto.randomUUID().replace(/-/g, '');
    const baseUrl = window.location.origin;
    const webhookUrl = `${baseUrl}/api/webhooks/whatsapp/${selectedDomain.name}/${webhookToken}`;
    
    form.setValue('webhookUrl', webhookUrl);
    setIsGeneratingWebhook(false);
    
    toast({
      title: "Success",
      description: "Webhook URL generated successfully",
    });
  };

  const testWhatsAppAPI = async () => {
    const businessId = form.getValues('businessId');
    const apiKey = form.getValues('apiKey');
    
    if (!businessId || !apiKey) {
      toast({
        title: "Missing Information",
        description: "Please enter both Business ID and API Key before testing",
        variant: "destructive",
      });
      return;
    }

    setIsTestingAPI(true);
    try {
      const response = await apiRequest("POST", "/api/whatsapp/test-api", {
        businessId,
        apiKey
      });
      const result = await response.json();
      
      if (result.success) {
        const phoneNumbers = result.phoneNumbers.map((num: any) => 
          `${num.display_phone_number} (${num.verified_name || 'Unnamed'})`
        ).join(', ');
        
        toast({
          title: "WhatsApp API Test Successful",
          description: result.phoneNumbers.length > 0 
            ? `Found ${result.phoneNumbers.length} phone numbers: ${phoneNumbers}`
            : "Connection successful, but no phone numbers found",
        });
      } else {
        throw new Error(result.message || 'API test failed');
      }
    } catch (error: any) {
      console.error('WhatsApp API test error:', error);
      toast({
        title: "WhatsApp API Test Failed",
        description: error.message || "Failed to test WhatsApp Business API connection",
        variant: "destructive",
      });
    } finally {
      setIsTestingAPI(false);
    }
  };

  const copyWebhookUrl = async () => {
    const webhookUrl = form.getValues('webhookUrl');
    if (!webhookUrl) {
      toast({
        title: "Error",
        description: "No webhook URL to copy",
        variant: "destructive",
      });
      return;
    }

    try {
      await navigator.clipboard.writeText(webhookUrl);
      toast({
        title: "Success",
        description: "Webhook URL copied to clipboard",
      });
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to copy webhook URL",
        variant: "destructive",
      });
    }
  };

  const onSubmit = (data: FormData) => {
    console.log("Form data being submitted:", data);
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
            <span>Add WhatsApp Business Account</span>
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
                      {domains && domains.map((domain: any) => (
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
              name="businessId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>WhatsApp Business ID</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter WhatsApp Business ID"
                      {...field}
                      data-testid="input-business-id"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">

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
                  <div className="space-y-2">
                    <div className="flex space-x-2">
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="Enter WhatsApp Business API key"
                          {...field}
                          data-testid="input-api-key"
                          className="flex-1"
                        />
                      </FormControl>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={testWhatsAppAPI}
                        disabled={isTestingAPI || !form.getValues('businessId') || !form.getValues('apiKey')}
                        className="shrink-0"
                        data-testid="button-test-api"
                      >
                        {isTestingAPI ? (
                          <span className="material-icons animate-spin text-sm">refresh</span>
                        ) : (
                          <span className="material-icons text-sm">api</span>
                        )}
                        Test API
                      </Button>
                    </div>
                    <p className="text-xs text-gray-600">
                      Test the WhatsApp Business API connection and view available phone numbers.
                    </p>
                  </div>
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
                  <div className="space-y-2">
                    <div className="flex space-x-2">
                      <FormControl>
                        <Input
                          type="url"
                          placeholder="Generate or enter webhook URL"
                          {...field}
                          data-testid="input-webhook-url"
                          className="flex-1"
                        />
                      </FormControl>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={generateWebhookUrl}
                        disabled={isGeneratingWebhook || !form.getValues('domainId')}
                        className="shrink-0"
                        data-testid="button-generate-webhook"
                      >
                        {isGeneratingWebhook ? (
                          <span className="material-icons animate-spin text-sm">refresh</span>
                        ) : (
                          <span className="material-icons text-sm">auto_fix_high</span>
                        )}
                        Generate
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={copyWebhookUrl}
                        disabled={!field.value}
                        className="shrink-0"
                        data-testid="button-copy-webhook"
                      >
                        <span className="material-icons text-sm">content_copy</span>
                        Copy
                      </Button>
                    </div>
                    <p className="text-xs text-gray-600">
                      Use the generated webhook URL in your Meta WhatsApp Business Account App configuration. WhatsApp will send requests to this URL for this business account.
                    </p>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />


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
                {createWhatsAppMutation.isPending ? "Creating..." : "Add WhatsApp Business"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
