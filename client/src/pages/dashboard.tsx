import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Sidebar } from "@/components/Sidebar";
import { TopHeader } from "@/components/TopHeader";
import { StatusCard } from "@/components/StatusCard";

export default function Dashboard() {
  const { toast } = useToast();

  // Fetch dashboard stats
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["/api/dashboard/stats"],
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
        description: "Failed to load dashboard statistics",
        variant: "destructive",
      });
    }
  });

  // Fetch Janus status
  const { data: janusStatus, isLoading: janusLoading } = useQuery({
    queryKey: ["/api/janus/status"],
    refetchInterval: 5000, // Refresh every 5 seconds
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        return; // Already handled above
      }
    }
  });

  // Fetch recent call routes
  const { data: routes, isLoading: routesLoading } = useQuery({
    queryKey: ["/api/call-routes"],
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        return; // Already handled above
      }
    }
  });

  if (statsLoading) {
    return (
      <div className="min-h-screen bg-surface flex">
        <Sidebar />
        <main className="flex-1">
          <TopHeader title="System Overview" breadcrumbs={[
            { label: "Dashboard", href: "/" },
            { label: "Overview" }
          ]} />
          <div className="p-6">
            <div className="animate-pulse space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-lg shadow p-6">
                    <div className="h-12 bg-gray-200 rounded mb-4"></div>
                    <div className="h-8 bg-gray-200 rounded mb-2"></div>
                    <div className="h-4 bg-gray-200 rounded"></div>
                  </div>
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
        <TopHeader title="System Overview" breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Overview" }
        ]} />
        
        <div className="p-6">
          {/* Status Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <StatusCard
              title="Active Domains"
              value={stats?.activeDomains || 0}
              icon="domain"
              trend="+2 this month"
              trendType="positive"
              data-testid="card-domains"
            />
            <StatusCard
              title="WhatsApp Numbers"
              value={stats?.whatsappNumbers || 0}
              icon="chat"
              trend="All active"
              trendType="positive"
              data-testid="card-whatsapp"
            />
            <StatusCard
              title="SIP Trunks"
              value={stats?.sipTrunks || 0}
              icon="settings_ethernet"
              trend={stats?.sipTrunks && stats.sipTrunks > 0 ? "All healthy" : "None configured"}
              trendType={stats?.sipTrunks && stats.sipTrunks > 0 ? "positive" : "warning"}
              data-testid="card-sip-trunks"
            />
            <StatusCard
              title="Active Routes"
              value={stats?.activeRoutes || 0}
              icon="alt_route"
              trend="All healthy"
              trendType="positive"
              data-testid="card-routes"
            />
          </div>

          {/* Main Dashboard Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Janus WebRTC Gateway Status */}
            <div className="lg:col-span-2 bg-white rounded-lg shadow" data-testid="panel-janus-status">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-gray-900">Janus WebRTC Gateway Status</h2>
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-secondary rounded-full"></div>
                    <span className="text-sm text-gray-600">Online</span>
                  </div>
                </div>
              </div>
              
              <div className="p-6">
                {janusLoading ? (
                  <div className="animate-pulse grid grid-cols-1 md:grid-cols-3 gap-6">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="text-center">
                        <div className="w-16 h-16 bg-gray-200 rounded-full mx-auto mb-3"></div>
                        <div className="h-4 bg-gray-200 rounded mb-2"></div>
                        <div className="h-3 bg-gray-200 rounded"></div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="text-center">
                      <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                        <span className="material-icons text-primary text-2xl">hub</span>
                      </div>
                      <h3 className="text-sm font-medium text-gray-900">Gateway Health</h3>
                      <p className="text-xs text-secondary mt-1" data-testid="text-gateway-health">
                        {janusStatus?.health || "Unknown"}
                      </p>
                    </div>
                    
                    <div className="text-center">
                      <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                        <span className="material-icons text-secondary text-2xl">call</span>
                      </div>
                      <h3 className="text-sm font-medium text-gray-900">Active Calls</h3>
                      <p className="text-xs text-gray-600 mt-1" data-testid="text-active-calls">
                        {janusStatus?.activeCalls || 0}
                      </p>
                    </div>
                    
                    <div className="text-center">
                      <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-3">
                        <span className="material-icons text-purple-600 text-2xl">memory</span>
                      </div>
                      <h3 className="text-sm font-medium text-gray-900">CPU Usage</h3>
                      <p className="text-xs text-gray-600 mt-1" data-testid="text-cpu-usage">
                        {janusStatus?.cpuUsage || 0}%
                      </p>
                    </div>
                  </div>
                )}
                
                {/* Plugin Status */}
                <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-900 mb-3">Plugin Status</h4>
                  <div className="space-y-2">
                    {janusStatus?.plugins?.map((plugin, index) => (
                      <div key={index} className="flex items-center justify-between">
                        <div className="flex items-center">
                          <div className="w-2 h-2 bg-secondary rounded-full mr-3"></div>
                          <span className="text-sm text-gray-700">{plugin.name}</span>
                        </div>
                        <span className="text-xs text-gray-500 capitalize">{plugin.status}</span>
                      </div>
                    )) || (
                      <div className="text-sm text-gray-500">Loading plugin status...</div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Actions Panel */}
            <div className="bg-white rounded-lg shadow" data-testid="panel-quick-actions">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">Quick Actions</h2>
              </div>
              
              <div className="p-6 space-y-4">
                <button className="w-full flex items-center p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors" data-testid="button-create-domain">
                  <span className="material-icons text-primary mr-3">add_circle</span>
                  <span className="text-sm font-medium text-gray-900">Create New Domain</span>
                </button>
                
                <button className="w-full flex items-center p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors" data-testid="button-add-whatsapp">
                  <span className="material-icons text-green-600 mr-3">chat</span>
                  <span className="text-sm font-medium text-gray-900">Add WhatsApp Number</span>
                </button>
                
                <button className="w-full flex items-center p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors" data-testid="button-configure-sip">
                  <span className="material-icons text-blue-600 mr-3">settings_ethernet</span>
                  <span className="text-sm font-medium text-gray-900">Configure SIP Trunk</span>
                </button>
                
                <button className="w-full flex items-center p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors" data-testid="button-create-route">
                  <span className="material-icons text-purple-600 mr-3">alt_route</span>
                  <span className="text-sm font-medium text-gray-900">Create Call Route</span>
                </button>
              </div>
              
              <div className="p-6 border-t border-gray-200">
                <h3 className="text-sm font-medium text-gray-900 mb-3">System Status</h3>
                <div className="space-y-3">
                  <div className="flex items-start space-x-3">
                    <div className="w-2 h-2 bg-secondary rounded-full mt-2 flex-shrink-0"></div>
                    <div>
                      <p className="text-xs text-gray-600">All systems operational</p>
                      <p className="text-xs text-gray-400">Just now</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-3">
                    <div className="w-2 h-2 bg-secondary rounded-full mt-2 flex-shrink-0"></div>
                    <div>
                      <p className="text-xs text-gray-600">WebRTC gateway healthy</p>
                      <p className="text-xs text-gray-400">2 minutes ago</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Call Routes */}
          <div className="mt-8 bg-white rounded-lg shadow" data-testid="table-recent-routes">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900">Recent Call Routes</h2>
                <button className="text-sm text-primary hover:text-blue-800 font-medium" data-testid="link-view-all-routes">
                  View all routes
                </button>
              </div>
            </div>
            
            <div className="overflow-x-auto">
              {routesLoading ? (
                <div className="p-6">
                  <div className="animate-pulse space-y-4">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="h-12 bg-gray-200 rounded"></div>
                    ))}
                  </div>
                </div>
              ) : routes && routes.length > 0 ? (
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Route Name</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">WhatsApp Number</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">NetSapiens Entity</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Domain</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Last Call</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {routes.slice(0, 5).map((route) => (
                      <tr key={route.id} data-testid={`row-route-${route.id}`}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{route.routeName}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{route.whatsappNumber.phoneNumber}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{route.netsapiensEntity.name}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{route.whatsappNumber.account.domain.name}</td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            route.isActive 
                              ? 'bg-green-100 text-green-800' 
                              : 'bg-gray-100 text-gray-800'
                          }`}>
                            {route.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                          {route.lastCallAt ? new Date(route.lastCallAt).toLocaleString() : 'Never'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="p-6 text-center text-gray-500">
                  <div className="w-12 h-12 mx-auto mb-4 text-gray-400">
                    <span className="material-icons text-4xl">alt_route</span>
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No call routes configured</h3>
                  <p className="text-sm text-gray-500 mb-4">Get started by creating your first call route to connect WhatsApp numbers with NetSapiens entities.</p>
                  <button className="text-sm text-primary hover:text-blue-800 font-medium" data-testid="button-create-first-route">
                    Create your first route
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
