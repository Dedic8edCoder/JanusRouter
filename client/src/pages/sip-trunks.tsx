import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Sidebar } from "@/components/Sidebar";
import { TopHeader } from "@/components/TopHeader";
import { Button } from "@/components/ui/button";
import { CreateSipTrunkModal } from "@/components/CreateSipTrunkModal";
import { EditSipTrunkModal } from "@/components/EditSipTrunkModal";
import { ViewSipTrunkModal } from "@/components/ViewSipTrunkModal";
import { BulkSyncModal } from "@/components/BulkSyncModal";

export default function SipTrunks() {
  const { toast } = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editTrunk, setEditTrunk] = useState<any>(null);
  const [viewTrunk, setViewTrunk] = useState<any>(null);
  const [isBulkSyncModalOpen, setIsBulkSyncModalOpen] = useState(false);

  const { data: sipTrunks = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/sip-trunks"],
    retry: false,
  });

  const deleteTrunkMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/sip-trunks/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sip-trunks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "SIP trunk deleted successfully",
      });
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
        description: "Failed to delete SIP trunk",
        variant: "destructive",
      });
    },
  });

  const handleDelete = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete SIP trunk "${name}"? This will also delete all associated call routes. This action cannot be undone.`)) {
      deleteTrunkMutation.mutate(id);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'inactive':
        return 'bg-red-100 text-red-800';
      case 'error':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-yellow-100 text-yellow-800';
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <TopHeader title="SIP Trunks" breadcrumbs={[
            { label: "Dashboard", href: "/" },
            { label: "SIP Trunks" }
          ]} />
          
          <div className="p-6">
            <div className="animate-pulse">
              <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-16 bg-gray-200 rounded"></div>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        <TopHeader title="SIP Trunks" breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "SIP Trunks" }
        ]} />
        
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">SIP Trunks</h1>
              <p className="text-gray-600 mt-1">Manage SIP trunk configurations for call routing</p>
            </div>
            <div className="flex gap-3">
              <Button 
                onClick={() => setIsBulkSyncModalOpen(true)}
                variant="outline"
                className="border-blue-500 text-blue-600 hover:bg-blue-50"
                data-testid="button-bulk-sync-sip-trunks"
              >
                <span className="material-icons mr-2">sync</span>
                Sync with Janus
              </Button>
              <Button 
                onClick={() => setIsCreateModalOpen(true)}
                className="bg-primary hover:bg-blue-700 text-white"
                data-testid="button-create-sip-trunk"
              >
                <span className="material-icons mr-2">settings_phone</span>
                Add SIP Trunk
              </Button>
            </div>
          </div>

          {Array.isArray(sipTrunks) && sipTrunks.length > 0 ? (
            <div className="bg-white rounded-lg shadow overflow-hidden" data-testid="table-sip-trunks">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Trunk</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">AOR</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Domain</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Auth User</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Max Calls</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {Array.isArray(sipTrunks) && sipTrunks.map((trunk: any) => (
                    <tr key={trunk.id} data-testid={`row-sip-trunk-${trunk.id}`}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center mr-3">
                            <span className="material-icons text-white">settings_phone</span>
                          </div>
                          <div>
                            <div className="text-sm font-medium text-gray-900">{trunk.name}</div>
                            {trunk.lastError && (
                              <div className="text-xs text-red-600 truncate max-w-xs" title={trunk.lastError}>
                                {trunk.lastError}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{trunk.aor}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{trunk.domain?.name || 'Unknown'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{trunk.authUser || '-'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {trunk.maxTotal > 0 ? trunk.maxTotal : 'Unlimited'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(trunk.status)}`}>
                          {trunk.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end space-x-2">
                          <button 
                            className="text-gray-600 hover:text-gray-800"
                            onClick={() => setViewTrunk(trunk)}
                            data-testid={`button-view-${trunk.id}`}
                            title="View details"
                          >
                            <span className="material-icons text-sm">visibility</span>
                          </button>
                          <button 
                            className="text-primary hover:text-blue-800"
                            onClick={() => setEditTrunk(trunk)}
                            data-testid={`button-edit-${trunk.id}`}
                            title="Edit trunk"
                          >
                            <span className="material-icons text-sm">edit</span>
                          </button>
                          <button 
                            className="text-red-600 hover:text-red-800"
                            onClick={() => handleDelete(trunk.id, trunk.name)}
                            disabled={deleteTrunkMutation.isPending}
                            data-testid={`button-delete-${trunk.id}`}
                            title="Delete trunk"
                          >
                            <span className="material-icons text-sm">delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="bg-white rounded-lg shadow p-6 text-center" data-testid="empty-state-sip-trunks">
              <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <span className="material-icons text-gray-400 text-2xl">settings_phone</span>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No SIP Trunks</h3>
              <p className="text-gray-600 mb-6">Get started by creating your first SIP trunk configuration.</p>
              <Button 
                onClick={() => setIsCreateModalOpen(true)}
                className="bg-primary hover:bg-blue-700 text-white"
                data-testid="button-create-first-sip-trunk"
              >
                <span className="material-icons mr-2">settings_phone</span>
                Create SIP Trunk
              </Button>
            </div>
          )}
        </div>
      </main>

      <CreateSipTrunkModal 
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />

      <EditSipTrunkModal 
        isOpen={!!editTrunk}
        onClose={() => setEditTrunk(null)}
        trunk={editTrunk}
      />

      <ViewSipTrunkModal 
        isOpen={!!viewTrunk}
        onClose={() => setViewTrunk(null)}
        trunk={viewTrunk}
      />

      <BulkSyncModal 
        isOpen={isBulkSyncModalOpen}
        onOpenChange={setIsBulkSyncModalOpen}
        sipTrunksCount={sipTrunks.length}
      />
    </div>
  );
}