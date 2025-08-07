import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Sidebar } from "@/components/Sidebar";
import { TopHeader } from "@/components/TopHeader";
import { Button } from "@/components/ui/button";
import { CreateWhatsAppModal } from "@/components/CreateWhatsAppModal";

export default function WhatsApp() {
  const { toast } = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const { data: whatsappNumbers, isLoading } = useQuery({
    queryKey: ["/api/whatsapp-numbers"],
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
        description: "Failed to load WhatsApp numbers",
        variant: "destructive",
      });
    }
  });

  const deleteNumberMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/whatsapp-numbers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp-numbers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "WhatsApp number deleted successfully",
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
        description: "Failed to delete WhatsApp number",
        variant: "destructive",
      });
    },
  });

  const handleDelete = (id: string, phoneNumber: string) => {
    if (confirm(`Are you sure you want to delete WhatsApp number "${phoneNumber}"? This will also delete all associated call routes. This action cannot be undone.`)) {
      deleteNumberMutation.mutate(id);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface flex">
        <Sidebar />
        <main className="flex-1">
          <TopHeader title="WhatsApp Business" breadcrumbs={[
            { label: "Dashboard", href: "/" },
            { label: "WhatsApp Business" }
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
        <TopHeader title="WhatsApp Business" breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "WhatsApp Business" }
        ]} />
        
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">WhatsApp Business</h1>
              <p className="text-gray-600 mt-1">Manage WhatsApp Business accounts and phone numbers</p>
            </div>
            <Button 
              onClick={() => setIsCreateModalOpen(true)}
              className="bg-green-600 hover:bg-green-700 text-white"
              data-testid="button-create-whatsapp"
            >
              <span className="material-icons mr-2">chat</span>
              Add WhatsApp Number
            </Button>
          </div>

          {whatsappNumbers && whatsappNumbers.length > 0 ? (
            <div className="bg-white rounded-lg shadow overflow-hidden" data-testid="table-whatsapp-numbers">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Phone Number</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Display Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Business Account</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Domain</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {whatsappNumbers.map((number: any) => (
                    <tr key={number.id} data-testid={`row-whatsapp-${number.id}`}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center mr-3">
                            <span className="material-icons text-white">chat</span>
                          </div>
                          <div>
                            <div className="text-sm font-medium text-gray-900">{number.phoneNumber}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{number.displayName || '-'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{number.account?.businessName || 'Unknown'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{number.account?.domain?.name || 'Unknown'}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          number.status === 'active' ? 'bg-green-100 text-green-800' : 
                          number.status === 'inactive' ? 'bg-red-100 text-red-800' : 
                          'bg-yellow-100 text-yellow-800'
                        }`}>
                          {number.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {number.createdAt ? new Date(number.createdAt).toLocaleDateString() : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end space-x-2">
                          <button 
                            className="text-primary hover:text-blue-800"
                            data-testid={`button-edit-${number.id}`}
                          >
                            <span className="material-icons text-sm">edit</span>
                          </button>
                          <button 
                            className="text-red-600 hover:text-red-800"
                            onClick={() => handleDelete(number.id, number.phoneNumber)}
                            disabled={deleteNumberMutation.isPending}
                            data-testid={`button-delete-${number.id}`}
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
            <div className="bg-white rounded-lg shadow p-12 text-center" data-testid="empty-state-whatsapp">
              <div className="w-16 h-16 mx-auto mb-4 text-gray-400">
                <span className="material-icons text-6xl">chat</span>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No WhatsApp numbers configured</h3>
              <p className="text-sm text-gray-500 mb-6">
                Get started by adding your first WhatsApp Business phone number. Each number can be routed to different NetSapiens entities.
              </p>
              <Button 
                onClick={() => setIsCreateModalOpen(true)}
                className="bg-green-600 hover:bg-green-700 text-white"
                data-testid="button-create-first-whatsapp"
              >
                <span className="material-icons mr-2">chat</span>
                Add your first WhatsApp number
              </Button>
            </div>
          )}
        </div>
      </main>

      <CreateWhatsAppModal 
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
    </div>
  );
}
