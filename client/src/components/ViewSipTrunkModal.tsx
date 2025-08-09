import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";

interface ViewSipTrunkModalProps {
  isOpen: boolean;
  onClose: () => void;
  trunk: any;
}

export function ViewSipTrunkModal({ isOpen, onClose, trunk }: ViewSipTrunkModalProps) {
  const { toast } = useToast();

  // Mutation to refresh connection details from NetSapiens
  const refreshConnectionMutation = useMutation({
    mutationFn: async () => {
      if (!trunk) return;
      await apiRequest("PUT", `/api/sip-trunks/${trunk.id}/refresh`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sip-trunks"] });
      toast({
        title: "Success",
        description: "Connection details refreshed from NetSapiens",
      });
      onClose(); // Close modal to show updated data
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
        description: "Failed to refresh connection details",
        variant: "destructive",
      });
    },
  });

  const formatValue = (value: any) => {
    if (value === null || value === undefined || value === '') {
      return 'Not specified';
    }
    return String(value);
  };

  if (!trunk) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>SIP Trunk Details</DialogTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refreshConnectionMutation.mutate()}
              disabled={refreshConnectionMutation.isPending}
              className="flex items-center gap-2"
              data-testid="button-refresh-connection"
            >
              <RefreshCw className={`h-4 w-4 ${refreshConnectionMutation.isPending ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Basic Information */}
          <div>
            <h3 className="text-lg font-medium text-gray-900 mb-3">Basic Information</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700">Name</label>
                <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                  {formatValue(trunk.name)}
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Status</label>
                <div className="mt-1">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    trunk.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                  }`}>
                    {formatValue(trunk.status)}
                  </span>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Domain</label>
                <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                  {formatValue(trunk.domainInfo?.name)}
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Max Concurrent Calls</label>
                <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                  {trunk.maxTotal > 0 ? trunk.maxTotal : 'Unlimited'}
                </div>
              </div>
            </div>
          </div>

          {/* SIP Configuration */}
          <div>
            <h3 className="text-lg font-medium text-gray-900 mb-3">SIP Configuration</h3>
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700">AOR (Address of Record)</label>
                <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm font-mono">
                  {formatValue(trunk.aor)}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">Auth User</label>
                  <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                    {formatValue(trunk.authUser)}
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Max Originating</label>
                  <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                    {formatValue(trunk.maxOrig)}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">Max Terminating</label>
                  <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                    {formatValue(trunk.maxTerm)}
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Authentication Key</label>
                  <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                    {trunk.authenticationKey ? '••••••••' : 'Not specified'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* NetSapiens Connection Information */}
          {(trunk.domain || trunk.connectionSipRegistrationUsername) && (
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-3">NetSapiens Connection</h3>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">Description</label>
                  <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                    {formatValue(trunk.description)}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700">NetSapiens Domain</label>
                    <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                      {formatValue(trunk.domain)}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Registration Username</label>
                    <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                      {formatValue(trunk.connectionSipRegistrationUsername)}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Registration Realm</label>
                    <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                      {formatValue(trunk.connectionSipRegistrationRealm)}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Registration Password</label>
                    <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                      {trunk.connectionSipRegistrationPassword ? '••••••••' : 'Not specified'}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Dial Plan</label>
                    <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                      {formatValue(trunk.dialPlan)}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Dial Policy</label>
                    <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                      {formatValue(trunk.dialPolicy)}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Origination Match Pattern</label>
                    <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm font-mono">
                      {formatValue(trunk.connectionOrigMatchPattern)}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Termination Match Pattern</label>
                    <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm font-mono">
                      {formatValue(trunk.connectionTermMatchPattern)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Timestamps */}
          <div>
            <h3 className="text-lg font-medium text-gray-900 mb-3">Timeline</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700">Created</label>
                <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                  {trunk.createdAt ? new Date(trunk.createdAt).toLocaleString() : 'Not available'}
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Last Updated</label>
                <div className="mt-1 px-3 py-2 bg-gray-50 border rounded-md text-sm">
                  {trunk.updatedAt ? new Date(trunk.updatedAt).toLocaleString() : 'Not available'}
                </div>
              </div>
            </div>
          </div>

          {/* Error Information */}
          {trunk.lastError && (
            <div>
              <h3 className="text-lg font-medium text-red-700 mb-3">Error Information</h3>
              <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-md text-sm text-red-700">
                {trunk.lastError}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end pt-4 border-t">
          <Button 
            onClick={onClose}
            variant="outline"
            data-testid="button-close-view"
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}