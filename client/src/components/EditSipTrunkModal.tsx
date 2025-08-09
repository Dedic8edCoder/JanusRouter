import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { z } from "zod";
import { useEffect } from "react";

const editSipTrunkSchema = z.object({
  name: z.string().min(1, "Name is required"),
  aor: z.string().min(1, "AOR is required"),
  toHostTrans: z.string().optional(),
  reqHostTrans: z.string().optional(),
  authUser: z.string().optional(),
  authenticationKey: z.string().optional(),
  maxOrig: z.number().min(0, "Must be a positive number").optional(),
  maxTerm: z.number().min(0, "Must be a positive number").optional(),
  maxTotal: z.number().min(0, "Must be a positive number").optional(),
  description: z.string().optional(),
  dialPlan: z.string().optional(),
  dialPolicy: z.string().optional(),
  connectionOrigMatchPattern: z.string().optional(),
  connectionTermMatchPattern: z.string().optional(),
  connectionSipRegistrationProxy: z.string().optional(),
});

type EditSipTrunkForm = z.infer<typeof editSipTrunkSchema>;

interface EditSipTrunkModalProps {
  isOpen: boolean;
  onClose: () => void;
  trunk: any;
}

export function EditSipTrunkModal({ isOpen, onClose, trunk }: EditSipTrunkModalProps) {
  const { toast } = useToast();
  
  const form = useForm<EditSipTrunkForm>({
    resolver: zodResolver(editSipTrunkSchema),
    defaultValues: {
      name: "",
      aor: "",
      toHostTrans: "",
      reqHostTrans: "",
      authUser: "",
      authenticationKey: "",
      maxOrig: 0,
      maxTerm: 0,
      maxTotal: 0,
      description: "",
      dialPlan: "",
      dialPolicy: "",
      connectionOrigMatchPattern: "",
      connectionTermMatchPattern: "",
      connectionSipRegistrationProxy: "",
    }
  });

  // Reset form when trunk changes
  useEffect(() => {
    if (trunk) {
      form.reset({
        name: trunk.name || "",
        aor: trunk.aor || "",
        toHostTrans: trunk.toHostTrans || "",
        reqHostTrans: trunk.reqHostTrans || "",
        authUser: trunk.authUser || "",
        authenticationKey: trunk.authenticationKey || "",
        maxOrig: trunk.maxOrig || 0,
        maxTerm: trunk.maxTerm || 0,
        maxTotal: trunk.maxTotal || 0,
        description: trunk.description || "",
        dialPlan: trunk.dialPlan || "",
        dialPolicy: trunk.dialPolicy || "",
        connectionOrigMatchPattern: trunk.connectionOrigMatchPattern || "",
        connectionTermMatchPattern: trunk.connectionTermMatchPattern || "",
        connectionSipRegistrationProxy: trunk.connectionSipRegistrationProxy || "",
      });
    }
  }, [trunk, form]);

  const updateMutation = useMutation({
    mutationFn: async (data: EditSipTrunkForm) => {
      console.log('Updating SIP trunk with data:', data);
      const response = await apiRequest(`/api/sip-trunks/${trunk.id}`, "PUT", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sip-trunks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "SIP trunk updated successfully",
      });
      onClose();
    },
    onError: (error: Error) => {
      console.error('SIP trunk update error:', error);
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
        description: error.message || "Failed to update SIP trunk",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: EditSipTrunkForm) => {
    updateMutation.mutate(data);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md" data-testid="modal-edit-sip-trunk">
        <DialogHeader>
          <DialogTitle>Edit SIP Trunk</DialogTitle>
          <DialogDescription>
            Update the SIP trunk configuration including proxy IP address for Janus Gateway integration.
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                {...form.register("name")}
                placeholder="Enter trunk name"
                data-testid="input-name"
              />
              {form.formState.errors.name && (
                <p className="text-red-500 text-sm mt-1">{form.formState.errors.name.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="aor">Address of Record (AOR) *</Label>
              <Input
                id="aor"
                {...form.register("aor")}
                placeholder="sip:username@domain.com"
                data-testid="input-aor"
              />
              {form.formState.errors.aor && (
                <p className="text-red-500 text-sm mt-1">{form.formState.errors.aor.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="authUser">Auth User</Label>
              <Input
                id="authUser"
                {...form.register("authUser")}
                placeholder="Authentication username"
                data-testid="input-auth-user"
              />
            </div>

            <div>
              <Label htmlFor="authenticationKey">Authentication Key</Label>
              <Input
                id="authenticationKey"
                type="password"
                {...form.register("authenticationKey")}
                placeholder="Authentication password"
                data-testid="input-auth-key"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="toHostTrans">To Host Translation</Label>
              <Input
                id="toHostTrans"
                {...form.register("toHostTrans")}
                placeholder="Target host"
                data-testid="input-to-host-trans"
              />
            </div>

            <div>
              <Label htmlFor="reqHostTrans">Request Host Translation</Label>
              <Input
                id="reqHostTrans"
                {...form.register("reqHostTrans")}
                placeholder="Request host"
                data-testid="input-req-host-trans"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label htmlFor="maxOrig">Max Origination</Label>
              <Input
                id="maxOrig"
                type="number"
                {...form.register("maxOrig", { valueAsNumber: true })}
                placeholder="0"
                data-testid="input-max-orig"
              />
            </div>

            <div>
              <Label htmlFor="maxTerm">Max Termination</Label>
              <Input
                id="maxTerm"
                type="number"
                {...form.register("maxTerm", { valueAsNumber: true })}
                placeholder="0"
                data-testid="input-max-term"
              />
            </div>

            <div>
              <Label htmlFor="maxTotal">Max Total</Label>
              <Input
                id="maxTotal"
                type="number"
                {...form.register("maxTotal", { valueAsNumber: true })}
                placeholder="0"
                data-testid="input-max-total"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              {...form.register("description")}
              placeholder="Enter description"
              data-testid="input-description"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="dialPlan">Dial Plan</Label>
              <Input
                id="dialPlan"
                {...form.register("dialPlan")}
                placeholder="Dial plan"
                data-testid="input-dial-plan"
              />
            </div>

            <div>
              <Label htmlFor="dialPolicy">Dial Policy</Label>
              <Input
                id="dialPolicy"
                {...form.register("dialPolicy")}
                placeholder="Dial policy"
                data-testid="input-dial-policy"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="connectionOrigMatchPattern">Connection Orig Match Pattern</Label>
              <Input
                id="connectionOrigMatchPattern"
                {...form.register("connectionOrigMatchPattern")}
                placeholder="Origination match pattern"
                data-testid="input-connection-orig-match-pattern"
              />
            </div>

            <div>
              <Label htmlFor="connectionTermMatchPattern">Connection Term Match Pattern</Label>
              <Input
                id="connectionTermMatchPattern"
                {...form.register("connectionTermMatchPattern")}
                placeholder="Termination match pattern"
                data-testid="input-connection-term-match-pattern"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="connectionSipRegistrationProxy">SIP Proxy IP Address *</Label>
            <Input
              id="connectionSipRegistrationProxy"
              {...form.register("connectionSipRegistrationProxy")}
              placeholder="Enter proxy IP address (e.g., 192.168.1.100)"
              data-testid="input-connection-sip-registration-proxy"
            />
            <p className="text-sm text-gray-500 mt-1">
              The IP address where SIP registration requests will be sent for Janus Gateway integration
            </p>
          </div>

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
              disabled={updateMutation.isPending}
              data-testid="button-save"
            >
              {updateMutation.isPending ? "Updating..." : "Update SIP Trunk"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}