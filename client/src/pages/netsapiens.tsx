import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Sidebar } from "@/components/Sidebar";
import { TopHeader } from "@/components/TopHeader";
import { Button } from "@/components/ui/button";
import { CreateNetsapiensModal } from "@/components/CreateNetsapiensModal";
import { EditNetsapiensModal } from "@/components/EditNetsapiensModal";

export default function NetSapiens() {
  const { toast } = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState<any>(null);

  const { data: netsapiensEntities = [], isLoading } = useQuery({
    queryKey: ["/api/netsapiens-entities"],
    retry: false,
  });

  const deleteEntityMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/netsapiens-entities/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/netsapiens-entities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "NetSapiens entity deleted successfully",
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
        description: "Failed to delete NetSapiens entity",
        variant: "destructive",
      });
    },
  });

  const handleDelete = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete NetSapiens entity "${name}"? This will also delete all associated call routes. This action cannot be undone.`)) {
      deleteEntityMutation.mutate(id);
    }
  };

  const handleEdit = (entity: any) => {
    setSelectedEntity(entity);
    setIsEditModalOpen(true);
  };

  const getEntityTypeIcon = (entityType: string) => {
    switch (entityType) {
      case "user":
        return "person";
      case "auto_attendant":
        return "support_agent";
      case "call_queue":
        return "queue";
      default:
        return "phone";
    }
  };

  const getEntityTypeColor = (entityType: string) => {
    switch (entityType) {
      case "user":
        return "bg-blue-500";
      case "auto_attendant":
        return "bg-orange-500";
      case "call_queue":
        return "bg-purple-500";
      default:
        return "bg-gray-500";
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex">
        <Sidebar />
        <main className="flex-1">
          <TopHeader title="NetSapiens" breadcrumbs={[
            { label: "Dashboard", href: "/" },
            { label: "NetSapiens" }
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
    <div className="min-h-screen bg-gray-50 flex">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        <TopHeader title="NetSapiens" breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "NetSapiens" }
        ]} />
        
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">NetSapiens Entities</h1>
              <p className="text-gray-600 mt-1">Manage NetSapiens users, auto attendants, and call queues</p>
            </div>
            <Button 
              onClick={() => setIsCreateModalOpen(true)}
              className="bg-primary hover:bg-blue-700 text-white"
              data-testid="button-create-netsapiens"
            >
              <span className="material-icons mr-2">phone</span>
              Add NetSapiens Entity
            </Button>
          </div>

          {netsapiensEntities && netsapiensEntities.length > 0 ? (
            <div className="bg-white rounded-lg shadow overflow-hidden" data-testid="table-netsapiens-entities">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Entity</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Entity ID</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Phone</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Domain</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {netsapiensEntities.map((entity: any) => (
                    <tr key={entity.id} data-testid={`row-netsapiens-${entity.id}`}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className={`w-10 h-10 ${getEntityTypeColor(entity.entityType)} rounded-lg flex items-center justify-center mr-3`}>
                            <span className="material-icons text-white">{getEntityTypeIcon(entity.entityType)}</span>
                          </div>
                          <div>
                            <div className="text-sm font-medium text-gray-900">{entity.name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                          {entity.entityType.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{entity.entityId}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{entity.email || '-'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{entity.phoneNumber || '-'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{entity.domain?.name || 'Unknown'}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          entity.status === 'active' ? 'bg-green-100 text-green-800' : 
                          entity.status === 'inactive' ? 'bg-red-100 text-red-800' : 
                          'bg-yellow-100 text-yellow-800'
                        }`}>
                          {entity.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end space-x-2">
                          <button 
                            className="text-primary hover:text-blue-800"
                            onClick={() => handleEdit(entity)}
                            data-testid={`button-edit-${entity.id}`}
                          >
                            <span className="material-icons text-sm">edit</span>
                          </button>
                          <button 
                            className="text-red-600 hover:text-red-800"
                            onClick={() => handleDelete(entity.id, entity.name)}
                            disabled={deleteEntityMutation.isPending}
                            data-testid={`button-delete-${entity.id}`}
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
            <div className="bg-white rounded-lg shadow p-12 text-center" data-testid="empty-state-netsapiens">
              <div className="w-16 h-16 mx-auto mb-4 text-gray-400">
                <span className="material-icons text-6xl">phone</span>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No NetSapiens entities configured</h3>
              <p className="text-sm text-gray-500 mb-6">
                Get started by adding your first NetSapiens entity. You can add users, auto attendants, or call queues that can receive calls from WhatsApp numbers.
              </p>
              <Button 
                onClick={() => setIsCreateModalOpen(true)}
                className="bg-primary hover:bg-blue-700 text-white"
                data-testid="button-create-first-netsapiens"
              >
                <span className="material-icons mr-2">phone</span>
                Add your first NetSapiens entity
              </Button>
            </div>
          )}
        </div>
      </main>

      <CreateNetsapiensModal 
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />

      <EditNetsapiensModal 
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        entity={selectedEntity}
      />
    </div>
  );
}
