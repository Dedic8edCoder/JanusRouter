import { useState, useEffect } from "react";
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

interface EditRouteModalProps {
  isOpen: boolean;
  onClose: () => void;
  route: any | null;
}

export function EditRouteModal({ isOpen, onClose, route }: EditRouteModalProps) {
  const { toast } = useToast();
  const [selectedResellerId, setSelectedResellerId] = useState<string>("");
  const [selectedDomainId, setSelectedDomainId] = useState<string>("");
  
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

  // Populate form when route changes
  useEffect(() => {
    if (route && isOpen) {
      form.setValue("routeName", route.routeName || "");
      form.setValue("whatsappNumberId", route.whatsappNumberId || "");
      form.setValue("netsapiensEntityId", route.netsapiensEntityId || "");
      form.setValue("priority", route.priority || 1);
      form.setValue("isActive", route.isActive !== undefined ? route.isActive : true);
      
      // Set the domain and reseller from the route data
      if (route.whatsappNumber?.account?.domainId) {
        setSelectedDomainId(route.whatsappNumber.account.domainId);
      }
      if (route.whatsappNumber?.account?.domain?.resellerId) {
        setSelectedResellerId(route.whatsappNumber.account.domain.resellerId);
      }
    }
  }, [route, isOpen, form]);

  // Fetch resellers
  const { data: resellers, isLoading: resellersLoading } = useQuery({
    queryKey: ["/api/resellers"],
    enabled: isOpen,
  });

  // Fetch all domains and filter client-side for the selected reseller
  const { data: allDomains, isLoading: domainsLoading } = useQuery({
    queryKey: ["/api/domains"],
    enabled: isOpen,
  });

  // Fetch WhatsApp numbers for selected domain
  const { data: allWhatsappNumbers, isLoading: whatsappLoading } = useQuery({
    queryKey: ["/api/whatsapp-numbers"],
    enabled: isOpen && !!selectedDomainId,
  });

  // Fetch NetSapiens entities for selected domain
  const { data: allNetsapiensEntities, isLoading: netsapiensLoading } = useQuery({
    queryKey: ["/api/netsapiens-entities"],
    enabled: isOpen && !!selectedDomainId,
  });

  // Filter WhatsApp numbers for the selected domain
  const whatsappNumbers = (allWhatsappNumbers as any[])?.filter((number: any) => 
    number.account?.domainId === selectedDomainId
  ) || [];

  // Filter NetSapiens entities for the selected domain
  const netsapiensEntities = (allNetsapiensEntities as any[])?.filter((entity: any) => 
    entity.domainId === selectedDomainId
  ) || [];

  // Filter domains for the selected reseller
  const filteredDomains = (allDomains as any[])?.filter((domain: any) => 
    domain.resellerId === selectedResellerId
  ) || [];

  // Reset form fields when selections change
  useEffect(() => {
    if (!selectedResellerId) {
      setSelectedDomainId("");
      form.setValue("whatsappNumberId", "");
      form.setValue("netsapiensEntityId", "");
    }
  }, [selectedResellerId, form]);

  useEffect(() => {
    if (!selectedDomainId) {
      form.setValue("whatsappNumberId", "");
      form.setValue("netsapiensEntityId", "");
    }
  }, [selectedDomainId, form]);

  const updateRouteMutation = useMutation({
    mutationFn: async (data: InsertCallRoute) => {
      const response = await apiRequest("PUT", `/api/call-routes/${route?.id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/call-routes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "Call route updated successfully",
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
        description: "Failed to update call route",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: InsertCallRoute) => {
    updateRouteMutation.mutate(data);
  };

  const handleClose = () => {
    form.reset();
    setSelectedResellerId("");
    setSelectedDomainId("");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]" data-testid="modal-edit-route">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <span className="material-icons text-purple-600">edit</span>
            <span>Edit Call Route</span>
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

            {/* Step 1: Select Reseller */}
            <FormItem>
              <FormLabel>Reseller</FormLabel>
              <Select 
                onValueChange={setSelectedResellerId} 
                value={selectedResellerId}
                disabled={resellersLoading}
              >
                <FormControl>
                  <SelectTrigger data-testid="select-reseller">
                    <SelectValue placeholder={resellersLoading ? "Loading resellers..." : "Select Reseller"} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {(resellers as any[])?.map((reseller: any) => (
                    <SelectItem key={reseller.id} value={reseller.id}>
                      {reseller.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormItem>

            {/* Step 2: Select Domain */}
            <FormItem>
              <FormLabel>Domain</FormLabel>
              <Select 
                onValueChange={setSelectedDomainId} 
                value={selectedDomainId}
                disabled={!selectedResellerId || domainsLoading}
              >
                <FormControl>
                  <SelectTrigger data-testid="select-domain">
                    <SelectValue placeholder={
                      !selectedResellerId ? "Select reseller first" :
                      domainsLoading ? "Loading domains..." : 
                      "Select Domain"
                    } />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {filteredDomains?.map((domain: any) => (
                    <SelectItem key={domain.id} value={domain.id}>
                      {domain.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormItem>

            {/* Step 3: Select WhatsApp Number */}
            <FormField
              control={form.control}
              name="whatsappNumberId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>WhatsApp Number</FormLabel>
                  <Select 
                    onValueChange={field.onChange} 
                    value={field.value}
                    disabled={!selectedDomainId || whatsappLoading}
                  >
                    <FormControl>
                      <SelectTrigger data-testid="select-whatsapp-number">
                        <SelectValue placeholder={
                          !selectedDomainId ? "Select domain first" :
                          whatsappLoading ? "Loading WhatsApp numbers..." :
                          whatsappNumbers.length === 0 ? "No WhatsApp numbers available for this domain" :
                          "Select WhatsApp Number"
                        } />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {whatsappNumbers?.map((number: any) => (
                        <SelectItem key={number.id} value={number.id}>
                          {number.phoneNumber}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Step 4: Select NetSapiens Entity */}
            <FormField
              control={form.control}
              name="netsapiensEntityId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>NetSapiens Entity</FormLabel>
                  <Select 
                    onValueChange={field.onChange} 
                    value={field.value}
                    disabled={!selectedDomainId || netsapiensLoading}
                  >
                    <FormControl>
                      <SelectTrigger data-testid="select-netsapiens-entity">
                        <SelectValue placeholder={
                          !selectedDomainId ? "Select domain first" :
                          netsapiensLoading ? "Loading NetSapiens entities..." :
                          netsapiensEntities.length === 0 ? "No NetSapiens entities available for this domain" :
                          "Select NetSapiens Entity"
                        } />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {netsapiensEntities?.map((entity: any) => (
                        <SelectItem key={entity.id} value={entity.id}>
                          {entity.name} ({entity.entityType})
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
                      value={field.value || ""}
                      onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : "")}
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
                    Update the route that connects the WhatsApp number to the NetSapiens entity through the SIP-to-WhatsApp Bridge.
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
                disabled={updateRouteMutation.isPending}
                className="bg-purple-600 hover:bg-purple-700 text-white"
                data-testid="button-submit-route"
              >
                {updateRouteMutation.isPending ? "Updating..." : "Update Route"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}