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

  const createPhoneNumberMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const numberData: InsertWhatsappNumber = {
        accountId: data.accountId,
        phoneNumber: data.phoneNumber,
        displayName: data.displayName || undefined,
        status: "active",
      };

      const response = await apiRequest("/api/whatsapp-numbers", "POST", numberData);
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
                  <Select onValueChange={field.onChange} value={field.value}>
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