import { useState } from "react";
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

interface CreateResellerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateResellerModal({ isOpen, onClose }: CreateResellerModalProps) {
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

  const createResellerMutation = useMutation({
    mutationFn: async (data: InsertReseller) => {
      const response = await apiRequest("POST", "/api/resellers", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/resellers"] });
      toast({
        title: "Success",
        description: "Reseller created successfully",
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
        description: "Failed to create reseller",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: InsertReseller) => {
    createResellerMutation.mutate(data);
  };

  const handleClose = () => {
    form.reset();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]" data-testid="modal-create-reseller">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <span className="material-icons text-primary">business</span>
            <span>Create New Reseller</span>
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
                    <FormLabel>Company Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Enter company name"
                        {...field}
                        data-testid="input-reseller-name"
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
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="Enter email address"
                        {...field}
                        data-testid="input-reseller-email"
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
                disabled={createResellerMutation.isPending}
                className="bg-primary hover:bg-blue-700 text-white"
                data-testid="button-submit-reseller"
              >
                {createResellerMutation.isPending ? "Creating..." : "Create Reseller"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
