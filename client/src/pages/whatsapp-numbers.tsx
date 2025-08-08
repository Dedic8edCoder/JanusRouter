import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Sidebar } from "@/components/Sidebar";
import { TopHeader } from "@/components/TopHeader";
import { Button } from "@/components/ui/button";
import { CreatePhoneNumberModal } from "@/components/CreatePhoneNumberModal";

export default function WhatsAppNumbers() {
  const { toast } = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const { data: whatsappNumbers = [], isLoading: numbersLoading } = useQuery<any[]>({
    queryKey: ["/api/whatsapp-numbers"],
  });

  const { data: whatsappAccounts = [], isLoading: accountsLoading } = useQuery<any[]>({
    queryKey: ["/api/whatsapp-accounts"],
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
        description: "WhatsApp phone number deleted successfully",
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
      console.error("Phone number deletion error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to delete WhatsApp phone number",
        variant: "destructive",
      });
    },
  });

  const handleDelete = (id: string, phoneNumber: string) => {
    if (window.confirm(`Are you sure you want to delete phone number "${phoneNumber}"? This will also delete all associated call routes. This action cannot be undone.`)) {
      deleteNumberMutation.mutate(id);
    }
  };

  if (numbersLoading || accountsLoading) {
    return (
      <div className="flex min-h-screen bg-gray-50">
        <Sidebar />
        <main className="flex-1 p-8">
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <main className="flex-1">
        <TopHeader title="WhatsApp Phone Numbers" />
        
        <div className="p-8">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">WhatsApp Phone Numbers</h1>
              <p className="text-gray-600 mt-1">Manage phone numbers for WhatsApp Business accounts</p>
            </div>
            <Button 
              onClick={() => setIsCreateModalOpen(true)}
              className="bg-secondary hover:bg-green-700 text-white"
              data-testid="button-create-number"
            >
              <span className="material-icons mr-2">add</span>
              Add Phone Number
            </Button>
          </div>

          {/* No WhatsApp accounts notice */}
          {whatsappAccounts.length === 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 mb-6">
              <div className="flex items-start space-x-3">
                <span className="material-icons text-yellow-600 mt-0.5">warning</span>
                <div>
                  <h3 className="text-sm font-medium text-yellow-800">No WhatsApp Business Accounts</h3>
                  <p className="text-sm text-yellow-700 mt-1">
                    You need to create a WhatsApp Business account first before adding phone numbers.
                  </p>
                  <a 
                    href="/whatsapp" 
                    className="text-sm text-yellow-800 font-medium underline hover:text-yellow-900 mt-2 inline-block"
                  >
                    Create WhatsApp Business Account →
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Phone Numbers Table */}
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Phone Number
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Display Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      WhatsApp Account
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Call Routes
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Created
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {whatsappNumbers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center">
                        <div className="flex flex-col items-center">
                          <span className="material-icons text-gray-400 text-4xl mb-2">phone</span>
                          <h3 className="text-lg font-medium text-gray-900 mb-1">No Phone Numbers</h3>
                          <p className="text-gray-500 mb-4">Get started by adding your first WhatsApp phone number.</p>
                          {whatsappAccounts.length > 0 && (
                            <Button 
                              onClick={() => setIsCreateModalOpen(true)}
                              className="bg-secondary hover:bg-green-700 text-white"
                              data-testid="button-create-first-number"
                            >
                              <span className="material-icons mr-2">add</span>
                              Add Phone Number
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    whatsappNumbers.map((number: any) => (
                      <tr key={number.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <span className="material-icons text-green-600 mr-2">phone</span>
                            <div>
                              <div className="text-sm font-medium text-gray-900">{number.phoneNumber}</div>
                              <div className="text-sm text-gray-500">{number.id}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">{number.displayName || '-'}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {number.account?.businessName || 'Unknown Account'}
                          </div>
                          <div className="text-sm text-gray-500">
                            {number.account?.domain?.name || 'No Domain'}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            number.status === 'active' 
                              ? 'bg-green-100 text-green-800'
                              : number.status === 'pending'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-red-100 text-red-800'
                          }`}>
                            {number.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                          {number._count?.callRoutes || 0} routes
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
                              data-testid={`button-delete-${number.id}`}
                            >
                              <span className="material-icons text-sm">delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>

      <CreatePhoneNumberModal 
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
    </div>
  );
}