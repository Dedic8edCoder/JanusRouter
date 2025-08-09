import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface ViewSipTrunkModalProps {
  isOpen: boolean;
  onClose: () => void;
  trunk: any;
}

export function ViewSipTrunkModal({ isOpen, onClose, trunk }: ViewSipTrunkModalProps) {
  if (!trunk) return null;

  const formatValue = (value: any) => {
    if (value === null || value === undefined || value === '') {
      return 'Not specified';
    }
    return String(value);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>SIP Trunk Details</DialogTitle>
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