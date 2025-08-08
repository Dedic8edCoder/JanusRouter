import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Sidebar } from "@/components/Sidebar";
import { TopHeader } from "@/components/TopHeader";
import { Button } from "@/components/ui/button";
import { CreateResellerModal } from "@/components/CreateResellerModal";
import { EditResellerModal } from "@/components/EditResellerModal";
import type { Reseller } from "@shared/schema";

export default function Resellers() {
  const { toast } = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedReseller, setSelectedReseller] = useState<Reseller | null>(null);

  const { data: resellers = [], isLoading } = useQuery({
    queryKey: ["/api/resellers"],
  });

  const deleteResellerMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/resellers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/resellers"] });
      toast({
        title: "Success",
        description: "Reseller deleted successfully",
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
        description: "Failed to delete reseller",
        variant: "destructive",
      });
    },
  });

  const handleDelete = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete reseller "${name}"? This action cannot be undone.`)) {
      deleteResellerMutation.mutate(id);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex">
        <Sidebar />
        <main className="flex-1">
          <TopHeader title="Resellers" breadcrumbs={[
            { label: "Dashboard", href: "/" },
            { label: "Resellers" }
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
        <TopHeader title="Resellers" breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Resellers" }
        ]} />
        
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">Resellers</h1>
              <p className="text-gray-600 mt-1">Manage reseller accounts and their domains</p>
            </div>
            <Button 
              onClick={() => setIsCreateModalOpen(true)}
              className="bg-primary hover:bg-blue-700 text-white"
              data-testid="button-create-reseller"
            >
              <span className="material-icons mr-2 text-base">add</span>
              Create Reseller
            </Button>
          </div>

          {resellers && resellers.length > 0 ? (
            <div className="bg-white rounded-lg shadow overflow-hidden" data-testid="table-resellers">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Phone</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Address</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {resellers.map((reseller: Reseller) => (
                    <tr key={reseller.id} data-testid={`row-reseller-${reseller.id}`}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center mr-3">
                            <span className="text-white font-medium text-sm">
                              {reseller.name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <div className="text-sm font-medium text-gray-900">{reseller.name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{reseller.email}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{reseller.phone || '-'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{reseller.address || '-'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {reseller.createdAt ? new Date(reseller.createdAt).toLocaleDateString() : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end space-x-2">
                          <button 
                            className="text-primary hover:text-blue-800"
                            onClick={() => {
                              setSelectedReseller(reseller);
                              setIsEditModalOpen(true);
                            }}
                            data-testid={`button-edit-${reseller.id}`}
                          >
                            <span className="material-icons text-sm">edit</span>
                          </button>
                          <button 
                            className="text-red-600 hover:text-red-800"
                            onClick={() => handleDelete(reseller.id, reseller.name)}
                            disabled={deleteResellerMutation.isPending}
                            data-testid={`button-delete-${reseller.id}`}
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
            <div className="bg-white rounded-lg shadow p-12 text-center" data-testid="empty-state-resellers">
              <div className="w-16 h-16 mx-auto mb-4 text-gray-400">
                <span className="material-icons text-6xl">business</span>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No resellers configured</h3>
              <p className="text-sm text-gray-500 mb-6">
                Get started by creating your first reseller account. Resellers can manage multiple domains and their associated services.
              </p>
              <Button 
                onClick={() => setIsCreateModalOpen(true)}
                className="bg-primary hover:bg-blue-700 text-white"
                data-testid="button-create-first-reseller"
              >
                <span className="material-icons mr-2">add</span>
                Create your first reseller
              </Button>
            </div>
          )}
        </div>
      </main>

      <CreateResellerModal 
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />

      <EditResellerModal 
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedReseller(null);
        }}
        reseller={selectedReseller}
      />
    </div>
  );
}
