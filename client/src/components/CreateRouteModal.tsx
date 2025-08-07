import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertCallRouteSchema, type InsertCallRoute } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

interface CreateRouteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateRouteModal({ isOpen, onClose }: CreateRouteModalProps) {
  const { toast } = useToast();
  
  const form = useForm<InsertCallRoute>({
    resolver: zodResolver(insertCallRouteSchema),
    defaultValues: {
      whatsappNumberId: "",
      netsapiensEntityId: "",
      routeName: "",
      priority: 1,
      isActive: true,
    },
  });

  const { data: whatsappNumbers, isLoading: whatsappLoading } = useQuery({
    queryKey: ["/api/whatsapp-numbers"],
    enabled: isOpen,
  });

  const { data: netsapiensEntities, isLoading: netsapiensLoading } = useQuery({
    queryKey: ["/api/netsapiens-entities"],
    enabled: isOpen,
  });

  const createRouteMutation = useMutation({
    mutationFn: async (data: InsertCallRoute) => {
      const response = await apiRequest("POST", "/api/call-routes", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/call-routes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "Call route created successfully",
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
        description: "Failed to create call route",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: InsertCallRoute) => {
    createRouteMutation.mutate(data);
  };

  const handleClose = () => {
    form.reset();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]" data-testid="modal-create-route">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <span className="material-icons text-purple-600">alt_route</span>
            <span>Create Call Route</span>
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="routeName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Route Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter route name"
                      {...field}
                      data-testid="input-route-name"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="whatsappNumberId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>WhatsApp Number</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-whatsapp-number">
                        <SelectValue placeholder="Select WhatsApp Number" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {whatsappNumbers?.map((number: any) => (
                        <SelectItem key={number.id} value={number.id}>
                          {number.phoneNumber} - {number.account?.domain?.name}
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
              name="netsapiensEntityId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>NetSapiens Entity</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-netsapiens-entity">
                        <SelectValue placeholder="Select NetSapiens Entity" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {netsapiensEntities?.map((entity: any) => (
                        <SelectItem key={entity.id} value={entity.id}>
                          {entity.name} ({entity.entityType}) - {entity.account?.domain?.name}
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
              name="priority"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Priority</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="1"
                      placeholder="1"
                      {...field}
                      onChange={(e) => field.onChange(parseInt(e.target.value))}
                      data-testid="input-priority"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="bg-purple-50 p-4 rounded-lg">
              <div className="flex items-start space-x-3">
                <span className="material-icons text-purple-600 mt-0.5">info</span>
                <div>
                  <h4 className="text-sm font-medium text-purple-800">Call Route Configuration</h4>
                  <p className="text-sm text-purple-700 mt-1">
                    This will create a route that connects the WhatsApp number to the NetSapiens entity through the Janus WebRTC Gateway.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                data-testid="button-cancel-route"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createRouteMutation.isPending}
                className="bg-purple-600 hover:bg-purple-700 text-white"
                data-testid="button-submit-route"
              >
                {createRouteMutation.isPending ? "Creating..." : "Create Route"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
