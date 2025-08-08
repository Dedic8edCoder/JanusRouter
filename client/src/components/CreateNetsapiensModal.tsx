import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertNetsapiensEntitySchema, type InsertNetsapiensEntity } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

interface CreateNetsapiensModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type FormData = {
  domainId: string;
  accountId: string;
  entityType: string;
  selectedEntityId: string;
};

type NetSapiensUser = {
  user: string;
  'name-first-name': string;
  'name-last-name': string;
  email?: string;
};

type NetSapiensAutoAttendant = {
  user: string;
  'attendant-name': string;
};

type NetSapiensCallQueue = {
  callqueue: string;
  description: string;
};

export function CreateNetsapiensModal({ isOpen, onClose }: CreateNetsapiensModalProps) {
  const { toast } = useToast();
  const [availableEntities, setAvailableEntities] = useState<any[]>([]);
  const [isLoadingEntities, setIsLoadingEntities] = useState(false);
  
  const form = useForm<FormData>({
    defaultValues: {
      domainId: "",
      accountId: "",
      entityType: "user",
      selectedEntityId: "",
    },
  });

  const { data: domains = [], isLoading: domainsLoading } = useQuery<any[]>({
    queryKey: ["/api/domains"],
    enabled: isOpen,
  });

  const { data: netsapiensAccounts = [], isLoading: accountsLoading } = useQuery<any[]>({
    queryKey: ["/api/netsapiens-accounts"],
    enabled: isOpen,
  });

  const selectedDomainId = form.watch("domainId");
  const selectedEntityType = form.watch("entityType");

  // Function to fetch available entities from NetSapiens API
  const fetchAvailableEntities = async (domainId: string, entityType: string) => {
    if (!domainId || !entityType) return;
    
    setIsLoadingEntities(true);
    try {
      let apiEndpoint = "";
      if (entityType === "user") {
        apiEndpoint = `/api/netsapiens/users/${domainId}`;
      } else if (entityType === "auto_attendant") {
        apiEndpoint = `/api/netsapiens/auto-attendants/${domainId}`;
      } else if (entityType === "call_queue") {
        apiEndpoint = `/api/netsapiens/call-queues/${domainId}`;
      }
      
      if (apiEndpoint) {
        const response = await apiRequest("GET", apiEndpoint);
        const entities = await response.json();
        setAvailableEntities(entities || []);
        
        if (entities && entities.length === 0) {
          const entityTypeName = entityType === 'user' ? 'users' : 
                                  entityType === 'auto_attendant' ? 'auto attendants' : 'call queues';
          toast({
            title: "No Entities Found",
            description: `No ${entityTypeName} found for this domain`,
            variant: "destructive",
          });
        }
      }
    } catch (error: any) {
      console.error('Error fetching NetSapiens entities:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to fetch available entities",
        variant: "destructive",
      });
      setAvailableEntities([]);
    } finally {
      setIsLoadingEntities(false);
    }
  };

  // Effect to fetch entities when domain or entity type changes
  useEffect(() => {
    if (selectedDomainId && selectedEntityType) {
      form.setValue('selectedEntityId', ''); // Reset selected entity
      fetchAvailableEntities(selectedDomainId, selectedEntityType);
    } else {
      setAvailableEntities([]);
    }
  }, [selectedDomainId, selectedEntityType, form]);

  // Function to find NetSapiens account for selected domain
  const getAccountForDomain = (domainId: string) => {
    if (!netsapiensAccounts || !domainId) return null;
    return netsapiensAccounts.find((account: any) => account.domainId === domainId);
  };

  const createNetsapiensMutation = useMutation({
    mutationFn: async (data: FormData) => {
      // Find the selected entity data
      const selectedEntity = availableEntities.find(entity => {
        if (selectedEntityType === 'user') {
          return entity.user === data.selectedEntityId;
        } else if (selectedEntityType === 'auto_attendant') {
          return entity.user === data.selectedEntityId;
        } else if (selectedEntityType === 'call_queue') {
          return entity.callqueue === data.selectedEntityId;
        }
        return false;
      });

      console.log('[DEBUG] Entity selection:', {
        selectedEntityType,
        selectedEntityId: data.selectedEntityId,
        availableEntities,
        selectedEntity
      });

      if (!selectedEntity) {
        throw new Error(`Selected ${selectedEntityType} entity not found`);
      }

      // Find or get the NetSapiens account for this domain
      let accountId = data.accountId;
      if (!accountId) {
        const account = getAccountForDomain(data.domainId);
        if (!account) {
          throw new Error('No NetSapiens account found for this domain. Please configure NetSapiens account first.');
        }
        accountId = account.id;
      }

      // Create the entity with data from NetSapiens API
      const entityData: InsertNetsapiensEntity = {
        accountId: accountId,
        entityType: selectedEntityType as "user" | "auto_attendant" | "call_queue",
        entityId: selectedEntityType === 'call_queue' ? selectedEntity.callqueue : selectedEntity.user,
        name: selectedEntityType === 'user' 
          ? `${selectedEntity['name-first-name']} ${selectedEntity['name-last-name']}`.trim()
          : selectedEntityType === 'auto_attendant' 
          ? selectedEntity['attendant-name']
          : selectedEntity.description,
        email: selectedEntity.email || undefined,
        phoneNumber: undefined,
        status: "active",
      };

      console.log('[DEBUG] Creating NetSapiens entity:', {
        formData: data,
        entityData,
        selectedEntityType,
        selectedEntity
      });

      const entityResponse = await apiRequest("POST", "/api/netsapiens-entities", entityData);
      return entityResponse.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/netsapiens-entities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "NetSapiens entity created successfully",
      });
      form.reset();
      setAvailableEntities([]);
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
        description: error.message || "Failed to create NetSapiens entity",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FormData) => {
    if (!data.selectedEntityId) {
      toast({
        title: "Validation Error",
        description: "Please select an entity from the list",
        variant: "destructive",
      });
      return;
    }
    createNetsapiensMutation.mutate(data);
  };

  const handleClose = () => {
    form.reset();
    setAvailableEntities([]);
    onClose();
  };

  // Format entity display text
  const formatEntityDisplay = (entity: any, entityType: string) => {
    if (entityType === 'user') {
      return `${entity.user} - ${entity['name-first-name']} ${entity['name-last-name']}`;
    } else if (entityType === 'auto_attendant') {
      return `${entity.user} - ${entity['attendant-name']}`;
    } else if (entityType === 'call_queue') {
      return `${entity.callqueue} - ${entity.description}`;
    }
    return entity.user || entity.callqueue;
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]" data-testid="modal-create-netsapiens">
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
                  <FormLabel>Domain <span className="text-red-500">*</span></FormLabel>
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

            <FormField
              control={form.control}
              name="entityType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Entity Type <span className="text-red-500">*</span></FormLabel>
                  <Select onValueChange={field.onChange} value={field.value} disabled={!selectedDomainId}>
                    <FormControl>
                      <SelectTrigger data-testid="select-entity-type">
                        <SelectValue placeholder={
                          !selectedDomainId ? "Select domain first" : "Select Entity Type"
                        } />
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
              name="selectedEntityId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Available {selectedEntityType === 'user' ? 'Users' : 'Auto Attendants'} <span className="text-red-500">*</span>
                  </FormLabel>
                  <Select 
                    onValueChange={field.onChange} 
                    value={field.value} 
                    disabled={!selectedDomainId || !selectedEntityType || isLoadingEntities}
                  >
                    <FormControl>
                      <SelectTrigger data-testid="select-netsapiens-entity">
                        <SelectValue placeholder={
                          isLoadingEntities 
                            ? `Loading ${selectedEntityType === 'user' ? 'users' : 
                                        selectedEntityType === 'auto_attendant' ? 'auto attendants' : 'call queues'}...`
                            : !selectedDomainId || !selectedEntityType
                            ? "Select domain and entity type first"
                            : availableEntities.length === 0
                            ? `No ${selectedEntityType === 'user' ? 'users' : 
                                    selectedEntityType === 'auto_attendant' ? 'auto attendants' : 'call queues'} available`
                            : `Select ${selectedEntityType === 'user' ? 'user' : 
                                       selectedEntityType === 'auto_attendant' ? 'auto attendant' : 'call queue'}`
                        } />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {availableEntities.map((entity: any, index: number) => {
                        const key = selectedEntityType === 'call_queue' ? entity.callqueue : entity.user;
                        return (
                          <SelectItem key={`${key}-${index}`} value={key}>
                            {formatEntityDisplay(entity, selectedEntityType)}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                  {isLoadingEntities && (
                    <div className="flex items-center space-x-2 mt-1">
                      <span className="material-icons animate-spin text-sm text-gray-500">refresh</span>
                      <span className="text-sm text-gray-500">
                        Fetching available {selectedEntityType === 'user' ? 'users' : 
                                           selectedEntityType === 'auto_attendant' ? 'auto attendants' : 'call queues'} from NetSapiens...
                      </span>
                    </div>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Display selected entity details */}
            {selectedDomainId && selectedEntityType && availableEntities.length > 0 && (
              <div className="bg-blue-50 p-4 rounded-lg">
                <div className="flex items-start space-x-3">
                  <span className="material-icons text-blue-600 mt-0.5">info</span>
                  <div>
                    <h4 className="text-sm font-medium text-blue-800">Entity Selection</h4>
                    <p className="text-sm text-blue-700 mt-1">
                      Select a {selectedEntityType === 'user' ? 'user' : 'auto attendant'} from your NetSapiens domain "{domains?.find((d: any) => d.id === selectedDomainId)?.name}".
                      {selectedEntityType === 'user' && ' Format: Extension - First Last'}
                      {selectedEntityType === 'auto_attendant' && ' Format: Extension - Attendant Name'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Show message if no NetSapiens account exists for domain */}
            {selectedDomainId && !getAccountForDomain(selectedDomainId) && (
              <div className="bg-yellow-50 p-4 rounded-lg">
                <div className="flex items-start space-x-3">
                  <span className="material-icons text-yellow-600 mt-0.5">warning</span>
                  <div>
                    <h4 className="text-sm font-medium text-yellow-800">NetSapiens Account Required</h4>
                    <p className="text-sm text-yellow-700 mt-1">
                      No NetSapiens account found for this domain. The system will use the reseller's NetSapiens credentials.
                    </p>
                  </div>
                </div>
              </div>
            )}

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
                disabled={createNetsapiensMutation.isPending || !form.watch('selectedEntityId')}
                className="bg-primary hover:bg-blue-700 text-white"
                data-testid="button-submit-netsapiens"
              >
                {createNetsapiensMutation.isPending ? "Adding..." : "Add Entity"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
