import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Sidebar } from "@/components/Sidebar";
import { TopHeader } from "@/components/TopHeader";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { isUnauthorizedError } from "@/lib/authUtils";

interface JanusSession {
  id: string;
  status: 'active' | 'inactive' | 'connecting';
  startedAt: string;
  endedAt?: string;
  participants: number;
  routeId?: string;
}

interface JanusStatus {
  health: string;
  activeCalls: number;
  cpuUsage: number;
  plugins: Array<{
    name: string;
    status: string;
  }>;
}

interface SipTrunkWithJanus {
  id: string;
  name: string;
  aor: string;
  status: string;
  janusStatus: {
    status: string;
    lastCheck: Date | null;
    inJanus: boolean;
  };
}

export default function JanusGateway() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const [selectedSession, setSelectedSession] = useState<string | null>(null);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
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
  }, [isAuthenticated, authLoading]);

  const { data: janusStatus, isLoading: statusLoading } = useQuery<JanusStatus>({
    queryKey: ["/api/janus/status"],
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  const { data: sessions = [], isLoading: sessionsLoading } = useQuery<JanusSession[]>({
    queryKey: ["/api/janus/sessions"],
    refetchInterval: 3000, // Refresh every 3 seconds
  });

  const { data: sipTrunks = [], isLoading: sipTrunksLoading } = useQuery<SipTrunkWithJanus[]>({
    queryKey: ["/api/janus/sip-trunks"],
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  const createSessionMutation = useMutation({
    mutationFn: async (routeId?: string) => {
      return await apiRequest("/api/janus/sessions", "POST", { routeId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/janus/sessions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/janus/status"] });
      toast({
        title: "Success",
        description: "Janus session created successfully",
      });
    },
    onError: (error) => {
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
        description: "Failed to create Janus session",
        variant: "destructive",
      });
    },
  });

  const destroySessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      return await apiRequest(`/api/janus/sessions/${sessionId}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/janus/sessions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/janus/status"] });
      setSelectedSession(null);
      toast({
        title: "Success",
        description: "Janus session destroyed successfully",
      });
    },
    onError: (error) => {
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
        description: "Failed to destroy Janus session",
        variant: "destructive",
      });
    },
  });

  const registerSipTrunkMutation = useMutation({
    mutationFn: async (trunkId: string) => {
      return await apiRequest(`/api/janus/sip-trunks/${trunkId}/register`, "POST");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/janus/sip-trunks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/janus/status"] });
      toast({
        title: "Success",
        description: "SIP trunk registration initiated successfully",
      });
    },
    onError: (error) => {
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
        description: "Failed to register SIP trunk with Janus Gateway",
        variant: "destructive",
      });
    },
  });

  const handleCreateSession = () => {
    createSessionMutation.mutate(undefined);
  };

  const handleRegisterSipTrunk = (trunkId: string) => {
    if (window.confirm("Are you sure you want to manually register this SIP trunk with Janus Gateway?")) {
      registerSipTrunkMutation.mutate(trunkId);
    }
  };

  const handleDestroySession = (sessionId: string) => {
    if (window.confirm("Are you sure you want to destroy this session? Active calls will be terminated.")) {
      destroySessionMutation.mutate(sessionId);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'excellent':
        return 'text-green-600';
      case 'good':
        return 'text-blue-600';
      case 'offline (mock mode)':
        return 'text-yellow-600';
      case 'error':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };

  const getSessionStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'connecting':
        return 'bg-yellow-100 text-yellow-800';
      case 'inactive':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (authLoading || statusLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex">
        <Sidebar />
        <main className="flex-1">
          <TopHeader title="Janus Gateway" breadcrumbs={[
            { label: "Dashboard", href: "/" },
            { label: "Janus Gateway" }
          ]} />
          <div className="p-6">
            <div className="animate-pulse space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-xl shadow-sm border p-6">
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
    <div className="min-h-screen bg-gray-50 flex">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        <TopHeader title="Janus WebRTC Gateway" breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Janus Gateway" }
        ]} />
        
        <div className="p-6 space-y-6">
          {/* Gateway Status Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-white rounded-xl shadow-sm border p-6" data-testid="card-gateway-health">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 mb-1">Gateway Health</p>
                  <p className={`text-2xl font-bold ${getStatusColor(janusStatus?.health || 'Unknown')}`}>
                    {janusStatus?.health || 'Unknown'}
                  </p>
                </div>
                <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center shadow-sm">
                  <span className="material-icons text-white text-xl">hub</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border p-6" data-testid="card-active-calls">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 mb-1">Active Calls</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {janusStatus?.activeCalls || 0}
                  </p>
                </div>
                <div className="w-12 h-12 bg-green-600 rounded-xl flex items-center justify-center shadow-sm">
                  <span className="material-icons text-white text-xl">call</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border p-6" data-testid="card-cpu-usage">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 mb-1">CPU Usage</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {janusStatus?.cpuUsage || 0}%
                  </p>
                </div>
                <div className="w-12 h-12 bg-purple-600 rounded-xl flex items-center justify-center shadow-sm">
                  <span className="material-icons text-white text-xl">memory</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border p-6" data-testid="card-sessions">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 mb-1">Sessions</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {(sessions as JanusSession[]).length}
                  </p>
                </div>
                <div className="w-12 h-12 bg-orange-600 rounded-xl flex items-center justify-center shadow-sm">
                  <span className="material-icons text-white text-xl">device_hub</span>
                </div>
              </div>
            </div>
          </div>

          {/* Plugin Status */}
          <div className="bg-white rounded-xl shadow-sm border" data-testid="panel-plugins">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Plugin Status</h2>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {janusStatus?.plugins?.map((plugin: any, index: number) => (
                  <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center space-x-3">
                      <div className={`w-3 h-3 rounded-full ${
                        plugin.status === 'active' ? 'bg-green-500' : 'bg-gray-400'
                      }`}></div>
                      <span className="font-medium text-gray-900">{plugin.name}</span>
                    </div>
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                      plugin.status === 'active' 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {plugin.status}
                    </span>
                  </div>
                )) || (
                  <div className="col-span-3 text-center text-gray-500 py-8">
                    No plugin information available
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sessions Management */}
          <div className="bg-white rounded-xl shadow-sm border" data-testid="panel-sessions">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Active Sessions</h2>
              <Button 
                onClick={handleCreateSession}
                disabled={createSessionMutation.isPending}
                className="bg-primary hover:bg-blue-700 text-white"
                data-testid="button-create-session"
              >
                <span className="material-icons mr-2 text-base">add</span>
                Create Session
              </Button>
            </div>
            
            <div className="p-6">
              {sessionsLoading ? (
                <div className="animate-pulse space-y-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-16 bg-gray-200 rounded"></div>
                  ))}
                </div>
              ) : (sessions as JanusSession[]).length > 0 ? (
                <div className="space-y-4">
                  {(sessions as JanusSession[]).map((session: JanusSession) => (
                    <div key={session.id} className="border rounded-lg p-4 flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                          <span className="material-icons text-blue-600">videocam</span>
                        </div>
                        <div>
                          <div className="font-medium text-gray-900">{session.id}</div>
                          <div className="text-sm text-gray-500">
                            Started: {new Date(session.startedAt).toLocaleString()}
                          </div>
                          <div className="text-sm text-gray-500">
                            Participants: {session.participants}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${getSessionStatusColor(session.status)}`}>
                          {session.status}
                        </span>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDestroySession(session.id)}
                          disabled={destroySessionMutation.isPending}
                          data-testid={`button-destroy-${session.id}`}
                        >
                          <span className="material-icons text-sm">delete</span>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center text-gray-500 py-8">
                  <span className="material-icons text-4xl text-gray-400 mb-4 block">device_hub</span>
                  <p className="text-lg font-medium mb-2">No Active Sessions</p>
                  <p className="text-sm">Create a new session to start managing WebRTC connections</p>
                </div>
              )}
            </div>
          </div>

          {/* SIP Trunk Registration Status */}
          <div className="bg-white rounded-xl shadow-sm border" data-testid="panel-sip-trunks">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">SIP Trunk Registration Status</h2>
              <p className="text-sm text-gray-500 mt-1">Shows NetSapiens registration status through Janus Gateway</p>
            </div>
            
            <div className="p-6">
              {sipTrunksLoading ? (
                <div className="animate-pulse space-y-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-16 bg-gray-200 rounded"></div>
                  ))}
                </div>
              ) : sipTrunks.length > 0 ? (
                <div className="space-y-4">
                  {sipTrunks.map((trunk) => (
                    <div key={trunk.id} className="border rounded-lg p-4 flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          trunk.janusStatus.inJanus 
                            ? trunk.janusStatus.status === 'registered' 
                              ? 'bg-green-100'
                              : 'bg-yellow-100'
                            : 'bg-red-100'
                        }`}>
                          <span className={`material-icons ${
                            trunk.janusStatus.inJanus 
                              ? trunk.janusStatus.status === 'registered' 
                                ? 'text-green-600'
                                : 'text-yellow-600'
                              : 'text-red-600'
                          }`}>
                            {trunk.janusStatus.inJanus 
                              ? trunk.janusStatus.status === 'registered' 
                                ? 'check_circle'
                                : 'warning'
                              : 'error'}
                          </span>
                        </div>
                        <div>
                          <div className="font-medium text-gray-900">{trunk.name}</div>
                          <div className="text-sm text-gray-500">{trunk.aor}</div>
                          <div className="text-xs text-gray-400">
                            {trunk.janusStatus.lastCheck 
                              ? `Last check: ${new Date(trunk.janusStatus.lastCheck).toLocaleString()}`
                              : 'Never checked'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <div className="text-right">
                          <div className={`px-2 py-1 text-xs font-medium rounded-full ${
                            trunk.janusStatus.inJanus
                              ? trunk.janusStatus.status === 'registered'
                                ? 'bg-green-100 text-green-800'
                                : trunk.janusStatus.status === 'offline'
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-red-100 text-red-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}>
                            {trunk.janusStatus.inJanus 
                              ? trunk.janusStatus.status === 'registered' 
                                ? 'Registered'
                                : trunk.janusStatus.status === 'offline'
                                  ? 'Gateway Offline'
                                  : 'Failed'
                              : 'Not in Gateway'
                            }
                          </div>
                          <div className={`px-2 py-1 text-xs font-medium rounded-full mt-1 ${
                            trunk.status === 'active' 
                              ? 'bg-blue-100 text-blue-800' 
                              : 'bg-gray-100 text-gray-800'
                          }`}>
                            DB: {trunk.status}
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRegisterSipTrunk(trunk.id)}
                          disabled={registerSipTrunkMutation.isPending}
                          className="ml-2"
                          data-testid={`button-register-${trunk.id}`}
                        >
                          <span className="material-icons text-sm mr-1">app_registration</span>
                          Register
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center text-gray-500 py-8">
                  <span className="material-icons text-4xl text-gray-400 mb-4 block">phone_in_talk</span>
                  <p className="text-lg font-medium mb-2">No SIP Trunks Configured</p>
                  <p className="text-sm">Create domains to automatically generate SIP trunks</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}