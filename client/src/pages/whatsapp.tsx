import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Sidebar } from "@/components/Sidebar";
import { TopHeader } from "@/components/TopHeader";
import { Button } from "@/components/ui/button";
import { CreateWhatsAppModal } from "@/components/CreateWhatsAppModal";
import { EditWhatsAppModal } from "@/components/EditWhatsAppModal";

export default function WhatsApp() {
  const { toast } = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<any>(null);

  const { data: whatsappAccounts = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/whatsapp-accounts"],
  });

  const deleteAccountMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest(`/api/whatsapp-accounts/${id}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp-accounts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "WhatsApp Business account deleted successfully",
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
        description: "Failed to delete WhatsApp Business account",
        variant: "destructive",
      });
    },
  });

  const handleEdit = (account: any) => {
    setSelectedAccount(account);
    setIsEditModalOpen(true);
  };

  const handleDelete = (id: string, businessName: string) => {
    if (window.confirm(`Are you sure you want to delete WhatsApp Business account "${businessName}"? This will also delete all phone numbers and call routes. This action cannot be undone.`)) {
      deleteAccountMutation.mutate(id);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex">
        <Sidebar />
        <main className="flex-1">
          <TopHeader title="WhatsApp Business" />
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
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <main className="flex-1">
        <TopHeader title="WhatsApp Business" />
        
        <div className="p-8">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">WhatsApp Business Accounts</h1>
              <p className="text-gray-600 mt-1">Manage WhatsApp Business accounts for your domains</p>
            </div>
            <Button 
              onClick={() => setIsCreateModalOpen(true)}
              className="bg-secondary hover:bg-green-700 text-white"
              data-testid="button-create-account"
            >
              <span className="material-icons mr-2">business</span>
              Create Business Account
            </Button>
          </div>

          {/* Navigation hint to Phone Numbers */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <div className="flex items-start space-x-3">
              <span className="material-icons text-blue-600 mt-0.5">info</span>
              <div>
                <h3 className="text-sm font-medium text-blue-800">Managing Phone Numbers</h3>
                <p className="text-sm text-blue-700 mt-1">
                  After creating a WhatsApp Business account, you can manage phone numbers in the dedicated{" "}
                  <a href="/whatsapp-numbers" className="font-medium underline hover:text-blue-900">
                    Phone Numbers section
                  </a>
                  .
                </p>
              </div>
            </div>
          </div>

          {/* Business Accounts Table */}
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Business Account
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Domain
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      API Key ID
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Phone Numbers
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
                  {whatsappAccounts && whatsappAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center">
                        <div className="flex flex-col items-center">
                          <span className="material-icons text-gray-400 text-4xl mb-2">business</span>
                          <h3 className="text-lg font-medium text-gray-900 mb-1">No Business Accounts</h3>
                          <p className="text-gray-500 mb-4">Get started by creating your first WhatsApp Business account.</p>
                          <Button 
                            onClick={() => setIsCreateModalOpen(true)}
                            className="bg-secondary hover:bg-green-700 text-white"
                            data-testid="button-create-first-account"
                          >
                            <span className="material-icons mr-2">business</span>
                            Create Business Account
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    whatsappAccounts && whatsappAccounts.map((account: any) => (
                      <tr key={account.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <span className="material-icons text-green-600 mr-2">business</span>
                            <div>
                              <div className="text-sm font-medium text-gray-900">{account.businessName}</div>
                              <div className="text-sm text-gray-500">{account.id}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">{account.domain?.name || 'Unknown Domain'}</div>
                          <div className="text-sm text-gray-500">{account.domain?.reseller?.name || 'Unknown Reseller'}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900 font-mono">{account.apiKeyId || '-'}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            account.status === 'active' 
                              ? 'bg-green-100 text-green-800'
                              : account.status === 'pending'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-red-100 text-red-800'
                          }`}>
                            {account.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                          {account._count?.phoneNumbers || 0} numbers
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                          {account.createdAt ? new Date(account.createdAt).toLocaleDateString() : '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <div className="flex items-center justify-end space-x-2">
                            <button 
                              className="text-primary hover:text-blue-800"
                              onClick={() => handleEdit(account)}
                              data-testid={`button-edit-${account.id}`}
                            >
                              <span className="material-icons text-sm">edit</span>
                            </button>
                            <button 
                              className="text-red-600 hover:text-red-800"
                              onClick={() => handleDelete(account.id, account.businessName)}
                              disabled={deleteAccountMutation.isPending}
                              data-testid={`button-delete-${account.id}`}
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

      <CreateWhatsAppModal 
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
      
      <EditWhatsAppModal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedAccount(null);
        }}
        account={selectedAccount}
      />
    </div>
  );
}
