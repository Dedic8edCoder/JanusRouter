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
  const [selectedResellerId, setSelectedResellerId] = useState<string>("");
  const [useManualInput, setUseManualInput] = useState(false);
  
  const form = useForm<InsertDomain>({
    resolver: zodResolver(insertDomainSchema),
    defaultValues: {
      name: "",
      resellerId: "",
      netsapiensDomainCode: "",
      status: "active",
    },
  });

  const { data: resellers, isLoading: resellersLoading } = useQuery({
    queryKey: ["/api/resellers"],
    enabled: isOpen,
  });

  // Fetch NetSapiens domains when reseller is selected
  const { data: netsapiensDomains, isLoading: netsapiensLoading, error: netsapiensError } = useQuery({
    queryKey: ["/api/netsapiens/domains", selectedResellerId],
    enabled: !!selectedResellerId && !useManualInput,
    retry: false,
  });

  // Check if selected reseller has NetSapiens integration
  const selectedReseller = resellers?.find((r: any) => r.id === selectedResellerId);
  const hasNetsapiensIntegration = selectedReseller && selectedReseller.netsapiensApiUrl && selectedReseller.netsapiensToken;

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
      
      console.error("Domain creation error:", error);
      let errorMessage = "Failed to create domain";
      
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
    
    createDomainMutation.mutate(data);
  };

  const handleClose = () => {
    form.reset();
    setSelectedResellerId("");
    setUseManualInput(false);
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
              name="resellerId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reseller *</FormLabel>
                  <Select 
                    onValueChange={(value) => {
                      field.onChange(value);
                      setSelectedResellerId(value);
                      setUseManualInput(false);
                      // Clear domain fields when reseller changes
                      form.setValue("name", "");
                      form.setValue("netsapiensDomainCode", "");
                    }} 
                    value={field.value} 
                    required
                  >
                    <FormControl>
                      <SelectTrigger data-testid="select-reseller">
                        <SelectValue placeholder="Select Reseller" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {resellersLoading ? (
                        <div className="p-2 text-sm text-gray-500">Loading resellers...</div>
                      ) : resellers && resellers.length > 0 ? (
                        resellers.map((reseller: any) => (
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

            {/* NetSapiens Integration Status */}
            {selectedResellerId && (
              <div className="space-y-3">
                {hasNetsapiensIntegration ? (
                  <div className="bg-green-50 p-3 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <span className="material-icons text-green-600 text-sm">check_circle</span>
                      <span className="text-sm text-green-800">NetSapiens integration available</span>
                    </div>
                    {!useManualInput && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setUseManualInput(true)}
                        className="mt-2 text-xs"
                      >
                        Use manual input instead
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="bg-yellow-50 p-3 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <span className="material-icons text-yellow-600 text-sm">warning</span>
                      <span className="text-sm text-yellow-800">No NetSapiens API credentials configured for this reseller</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Domain Selection */}
            {selectedResellerId && hasNetsapiensIntegration && !useManualInput ? (
              /* NetSapiens Domain Dropdown */
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>NetSapiens Domain *</FormLabel>
                    <Select 
                      onValueChange={(value) => {
                        field.onChange(value);
                        // Auto-set domain code from NetSapiens domain description
                        const selectedDomain = netsapiensDomains?.find((d: any) => d.domain === value);
                        if (selectedDomain) {
                          form.setValue("netsapiensDomainCode", selectedDomain.description || selectedDomain.domain || value);
                        }
                      }} 
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-netsapiens-domain">
                          <SelectValue placeholder="Select Domain from NetSapiens" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {netsapiensLoading ? (
                          <div className="p-2 text-sm text-gray-500">Loading domains from NetSapiens...</div>
                        ) : netsapiensError ? (
                          <div className="p-2 text-sm text-red-600">
                            Error loading domains. 
                            <Button
                              type="button"
                              variant="link"
                              size="sm"
                              onClick={() => setUseManualInput(true)}
                              className="h-auto p-0 text-red-600 underline"
                            >
                              Use manual input
                            </Button>
                          </div>
                        ) : netsapiensDomains && netsapiensDomains.length > 0 ? (
                          netsapiensDomains.map((domain: any) => (
                            <SelectItem key={domain.domain || domain.name} value={domain.domain || domain.name}>
                              {domain.domain || domain.name}
                            </SelectItem>
                          ))
                        ) : (
                          <div className="p-2 text-sm text-gray-500">
                            No domains found in NetSapiens.
                            <Button
                              type="button"
                              variant="link"
                              size="sm"
                              onClick={() => setUseManualInput(true)}
                              className="h-auto p-0 text-blue-600 underline"
                            >
                              Use manual input
                            </Button>
                          </div>
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : (
              /* Manual Domain Input */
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
            )}

            <FormField
              control={form.control}
              name="netsapiensDomainCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Domain Name *</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter domain name"
                      {...field}
                      data-testid="input-domain-name-code"
                      required
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="flex items-start space-x-3">
                <span className="material-icons text-primary mt-0.5">info</span>
                <div>
                  <h4 className="text-sm font-medium text-primary">Auto-Configuration</h4>
                  <p className="text-sm text-blue-700 mt-1">
                    A SIP trunk will be automatically created for this domain using the NetSapiens domain code.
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
                disabled={createDomainMutation.isPending || resellersLoading || !resellers || resellers.length === 0}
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
