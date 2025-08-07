import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Sidebar } from "@/components/Sidebar";
import { TopHeader } from "@/components/TopHeader";
import { Button } from "@/components/ui/button";
import { CreateDomainModal } from "@/components/CreateDomainModal";

export default function Domains() {
  const { toast } = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const { data: domains, isLoading } = useQuery({
    queryKey: ["/api/domains"],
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
        description: "Failed to load domains",
        variant: "destructive",
      });
    }
  });

  const deleteDomainMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/domains/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/domains"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "Domain deleted successfully",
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
        description: "Failed to delete domain",
        variant: "destructive",
      });
    },
  });

  const handleDelete = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete domain "${name}"? This will also delete all associated WhatsApp accounts, NetSapiens accounts, and call routes. This action cannot be undone.`)) {
      deleteDomainMutation.mutate(id);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface flex">
        <Sidebar />
        <main className="flex-1">
          <TopHeader title="Domains" breadcrumbs={[
            { label: "Dashboard", href: "/" },
            { label: "Domains" }
          ]} />
          <div className="p-6">
            <div className="animate-pulse space-y-4">
              <div className="h-8 bg-gray-200 rounded w-1/4"></div>
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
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
    <div className="min-h-screen bg-surface flex">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        <TopHeader title="Domains" breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Domains" }
        ]} />
        
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">Domains</h1>
              <p className="text-gray-600 mt-1">Manage domains and their associated services</p>
            </div>
            <Button 
              onClick={() => setIsCreateModalOpen(true)}
              className="bg-primary hover:bg-blue-700 text-white"
              data-testid="button-create-domain"
            >
              <span className="material-icons mr-2">add</span>
              Create Domain
            </Button>
          </div>

          {domains && domains.length > 0 ? (
            <div className="bg-white rounded-lg shadow overflow-hidden" data-testid="table-domains">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Domain</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Reseller</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">NetSapiens Server</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">SIP Port</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {domains.map((domain: any) => (
                    <tr key={domain.id} data-testid={`row-domain-${domain.id}`}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-secondary rounded-lg flex items-center justify-center mr-3">
                            <span className="material-icons text-white">domain</span>
                          </div>
                          <div>
                            <div className="text-sm font-medium text-gray-900">{domain.name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{domain.reseller?.name || 'Unknown'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{domain.netsapiensServer}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{domain.sipPort}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          domain.status === 'active' ? 'bg-green-100 text-green-800' : 
                          domain.status === 'inactive' ? 'bg-red-100 text-red-800' : 
                          'bg-yellow-100 text-yellow-800'
                        }`}>
                          {domain.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {domain.createdAt ? new Date(domain.createdAt).toLocaleDateString() : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end space-x-2">
                          <button 
                            className="text-primary hover:text-blue-800"
                            data-testid={`button-edit-${domain.id}`}
                          >
                            <span className="material-icons text-sm">edit</span>
                          </button>
                          <button 
                            className="text-red-600 hover:text-red-800"
                            onClick={() => handleDelete(domain.id, domain.name)}
                            disabled={deleteDomainMutation.isPending}
                            data-testid={`button-delete-${domain.id}`}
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
            <div className="bg-white rounded-lg shadow p-12 text-center" data-testid="empty-state-domains">
              <div className="w-16 h-16 mx-auto mb-4 text-gray-400">
                <span className="material-icons text-6xl">domain</span>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No domains configured</h3>
              <p className="text-sm text-gray-500 mb-6">
                Get started by creating your first domain. Each domain will have its own WhatsApp Business account, NetSapiens account, and SIP trunk.
              </p>
              <Button 
                onClick={() => setIsCreateModalOpen(true)}
                className="bg-primary hover:bg-blue-700 text-white"
                data-testid="button-create-first-domain"
              >
                <span className="material-icons mr-2">add</span>
                Create your first domain
              </Button>
            </div>
          )}
        </div>
      </main>

      <CreateDomainModal 
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
    </div>
  );
}
