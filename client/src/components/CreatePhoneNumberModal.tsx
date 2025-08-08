import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertWhatsappNumberSchema, type InsertWhatsappNumber } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

interface CreatePhoneNumberModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type FormData = {
  accountId: string;
  phoneNumber: string;
  displayName: string;
};

export function CreatePhoneNumberModal({ isOpen, onClose }: CreatePhoneNumberModalProps) {
  const { toast } = useToast();
  const [availableNumbers, setAvailableNumbers] = useState<any[]>([]);
  const [isLoadingNumbers, setIsLoadingNumbers] = useState(false);
  
  const form = useForm<FormData>({
    defaultValues: {
      accountId: "",
      phoneNumber: "",
      displayName: "",
    },
  });

  const { data: whatsappAccounts = [], isLoading: accountsLoading } = useQuery<any[]>({
    queryKey: ["/api/whatsapp-accounts"],
    enabled: isOpen,
  });

  const fetchAvailableNumbers = async (accountId: string) => {
    const selectedAccount = whatsappAccounts.find(acc => acc.id === accountId);
    if (!selectedAccount?.businessId || !selectedAccount?.apiKey) {
      toast({
        title: "Configuration Missing",
        description: "Business ID or API Key not found for this account",
        variant: "destructive",
      });
      return;
    }

    setIsLoadingNumbers(true);
    try {
      const response = await apiRequest("POST", "/api/whatsapp/test-api", {
        businessId: selectedAccount.businessId,
        apiKey: selectedAccount.apiKey
      });
      const result = await response.json();
      
      if (result.success) {
        setAvailableNumbers(result.phoneNumbers || []);
        if (result.phoneNumbers.length === 0) {
          toast({
            title: "No Phone Numbers",
            description: "No phone numbers found for this WhatsApp Business account",
            variant: "destructive",
          });
        }
      } else {
        throw new Error(result.message || 'Failed to fetch phone numbers');
      }
    } catch (error: any) {
      console.error('Error fetching WhatsApp numbers:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to fetch available phone numbers",
        variant: "destructive",
      });
      setAvailableNumbers([]);
    } finally {
      setIsLoadingNumbers(false);
    }
  };

  const handleAccountChange = (accountId: string) => {
    form.setValue('accountId', accountId);
    form.setValue('phoneNumber', ''); // Reset phone number when account changes
    setAvailableNumbers([]);
    if (accountId) {
      fetchAvailableNumbers(accountId);
    }
  };

  const createPhoneNumberMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const numberData: InsertWhatsappNumber = {
        accountId: data.accountId,
        phoneNumber: data.phoneNumber,
        displayName: data.displayName || undefined,
        status: "active",
      };

      const response = await apiRequest("POST", "/api/whatsapp-numbers", numberData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp-numbers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "WhatsApp phone number created successfully",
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
        description: "Failed to create WhatsApp phone number",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FormData) => {
    createPhoneNumberMutation.mutate(data);
  };

  const handleClose = () => {
    form.reset();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]" data-testid="modal-create-phone-number">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <span className="material-icons text-green-600">phone</span>
            <span>Add Phone Number</span>
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="accountId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>WhatsApp Business Account <span className="text-red-500">*</span></FormLabel>
                  <Select onValueChange={handleAccountChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-whatsapp-account">
                        <SelectValue placeholder="Select WhatsApp Business Account" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {whatsappAccounts && whatsappAccounts.map((account: any) => (
                        <SelectItem key={account.id} value={account.id}>
                          {account.businessName} ({account.domain?.name})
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
              name="phoneNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone Number <span className="text-red-500">*</span></FormLabel>
                  <Select onValueChange={field.onChange} value={field.value} disabled={!form.getValues('accountId') || isLoadingNumbers}>
                    <FormControl>
                      <SelectTrigger data-testid="select-phone-number">
                        <SelectValue placeholder={
                          isLoadingNumbers 
                            ? "Loading phone numbers..." 
                            : !form.getValues('accountId')
                            ? "Select business account first"
                            : availableNumbers.length === 0
                            ? "No phone numbers available"
                            : "Select phone number"
                        } />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {availableNumbers.map((number: any) => (
                        <SelectItem key={number.id} value={number.display_phone_number}>
                          {number.display_phone_number} {number.verified_name && `(${number.verified_name})`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {isLoadingNumbers && (
                    <div className="flex items-center space-x-2 mt-1">
                      <span className="material-icons animate-spin text-sm text-gray-500">refresh</span>
                      <span className="text-sm text-gray-500">Fetching available phone numbers...</span>
                    </div>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="displayName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Display Name (Optional)</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Customer Support"
                      {...field}
                      data-testid="input-display-name"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="flex items-start space-x-3">
                <span className="material-icons text-blue-600 mt-0.5">info</span>
                <div>
                  <h4 className="text-sm font-medium text-blue-800">Phone Number Setup</h4>
                  <p className="text-sm text-blue-700 mt-1">
                    Make sure the phone number is verified with WhatsApp Business and properly configured in your business account.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                data-testid="button-cancel-phone-number"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createPhoneNumberMutation.isPending}
                className="bg-green-600 hover:bg-green-700 text-white"
                data-testid="button-submit-phone-number"
              >
                {createPhoneNumberMutation.isPending ? "Adding..." : "Add Phone Number"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}