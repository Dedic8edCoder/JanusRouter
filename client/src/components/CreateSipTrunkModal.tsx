import { useQuery, useMutation } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const createSipTrunkSchema = z.object({
  domainId: z.string().min(1, "Domain is required"),
  connectionId: z.string().min(1, "Connection is required"),
  name: z.string().min(1, "Name is required"),
  maxTotal: z.number().min(0, "Max calls must be 0 or greater").optional(),
});

type CreateSipTrunkForm = z.infer<typeof createSipTrunkSchema>;

interface CreateSipTrunkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateSipTrunkModal({ isOpen, onClose }: CreateSipTrunkModalProps) {
  const { toast } = useToast();
  const [selectedDomainId, setSelectedDomainId] = useState<string>("");

  const form = useForm<CreateSipTrunkForm>({
    resolver: zodResolver(createSipTrunkSchema),
    defaultValues: {
      domainId: "",
      connectionId: "",
      name: "",
      maxTotal: 0,
    },
  });

  // Fetch domains
  const { data: domains = [] } = useQuery<any[]>({
    queryKey: ["/api/domains"],
    retry: false,
  });

  // Fetch connections for selected domain with no caching for real-time data
  const { data: connections = [], isLoading: connectionsLoading, refetch: refetchConnections } = useQuery<any[]>({
    queryKey: ["/api/netsapiens/connections", selectedDomainId],
    retry: false,
    enabled: !!selectedDomainId,
    staleTime: 0, // Always consider data stale
    gcTime: 0, // Don't cache at all
    refetchOnMount: true, // Always refetch when component mounts
    refetchOnWindowFocus: true, // Refetch when window gains focus
  });

  // Reset form when modal closes and refetch connections when opened
  useEffect(() => {
    if (!isOpen) {
      form.reset();
      setSelectedDomainId("");
    } else if (isOpen && selectedDomainId) {
      // Force refetch connections when modal opens
      refetchConnections();
    }
  }, [isOpen, form, selectedDomainId, refetchConnections]);

  const createTrunkMutation = useMutation({
    mutationFn: async (data: CreateSipTrunkForm) => {
      // Find the selected connection data
      const selectedConnection = connections.find(conn => conn.id === data.connectionId);
      if (!selectedConnection) {
        throw new Error("Selected connection not found");
      }

      const trunkData = {
        domainId: data.domainId,
        name: data.name,
        maxTotal: data.maxTotal || 0,
        // NetSapiens connection data for Janus Gateway
        domain: selectedConnection.domain,
        connectionSipRegistrationPassword: selectedConnection["connection-sip-registration-password"],
        connectionSipRegistrationRealm: selectedConnection["connection-sip-registration-realm"], 
        connectionSipRegistrationUsername: selectedConnection["connection-sip-registration-username"],
        description: selectedConnection.description,
        dialPlan: selectedConnection["dial-plan"],
        dialPolicy: selectedConnection["dial-policy"],
        connectionOrigMatchPattern: selectedConnection["connection-orig-match-pattern"],
        connectionTermMatchPattern: selectedConnection["connection-term-match-pattern"],
        // Generate AOR and auth user from connection data
        aor: `${selectedConnection["connection-sip-registration-username"]}@${selectedConnection.domain}`,
        authUser: selectedConnection["connection-sip-registration-username"],
        status: "active",
      };

      await apiRequest("POST", "/api/sip-trunks", trunkData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sip-trunks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "SIP trunk created successfully",
      });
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
        description: "Failed to create SIP trunk",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: CreateSipTrunkForm) => {
    createTrunkMutation.mutate(data);
  };

  const handleDomainChange = (domainId: string) => {
    setSelectedDomainId(domainId);
    form.setValue("domainId", domainId);
    form.setValue("connectionId", ""); // Reset connection when domain changes
    
    // Clear connections cache for this domain to force fresh fetch
    queryClient.removeQueries({ 
      queryKey: ["/api/netsapiens/connections", domainId] 
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create SIP Trunk</DialogTitle>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="domainId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Domain</FormLabel>
                  <FormControl>
                    <Select 
                      value={field.value} 
                      onValueChange={handleDomainChange}
                      data-testid="select-domain"
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a domain" />
                      </SelectTrigger>
                      <SelectContent>
                        {domains.map((domain: any) => (
                          <SelectItem key={domain.id} value={domain.id}>
                            {domain.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="connectionId"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between">
                    <FormLabel>NetSapiens Connection</FormLabel>
                    {selectedDomainId && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => refetchConnections()}
                        disabled={connectionsLoading}
                        className="h-6 px-2"
                        data-testid="button-refresh-connections"
                      >
                        <RefreshCw className={`h-3 w-3 ${connectionsLoading ? 'animate-spin' : ''}`} />
                      </Button>
                    )}
                  </div>
                  <FormControl>
                    <Select 
                      value={field.value} 
                      onValueChange={field.onChange}
                      disabled={!selectedDomainId || connectionsLoading}
                      data-testid="select-connection"
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={
                          !selectedDomainId 
                            ? "Select a domain first" 
                            : connectionsLoading 
                            ? "Loading connections..." 
                            : "Select a connection"
                        } />
                      </SelectTrigger>
                      <SelectContent>
                        {connections.map((connection: any) => (
                          <SelectItem key={connection.id} value={connection.id}>
                            {connection.description} ({connection["connection-sip-registration-username"]})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Trunk Name</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Enter trunk name" 
                      {...field}
                      data-testid="input-name"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="maxTotal"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Max Concurrent Calls (0 = unlimited)</FormLabel>
                  <FormControl>
                    <Input 
                      type="number"
                      min="0"
                      placeholder="0" 
                      {...field}
                      onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                      data-testid="input-max-calls"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end space-x-2 pt-4">
              <Button 
                type="button" 
                variant="outline" 
                onClick={onClose}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={createTrunkMutation.isPending}
                data-testid="button-create"
              >
                {createTrunkMutation.isPending ? "Creating..." : "Create Trunk"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}