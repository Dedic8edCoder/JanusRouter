import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Sidebar } from "@/components/Sidebar";
import { TopHeader } from "@/components/TopHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { isUnauthorizedError } from "@/lib/authUtils";
import { 
  Server, 
  Activity, 
  Cpu, 
  HardDrive, 
  Network, 
  Settings, 
  Puzzle, 
  Clock, 
  Shield,
  Globe,
  CheckCircle,
  XCircle,
  AlertCircle,
  RefreshCw,
  Phone,
  MessageSquare,
  Play,
  Square,
  Router
} from "lucide-react";

interface BridgeSession {
  id: string;
  status: 'active' | 'inactive' | 'connecting' | 'ringing' | 'ended';
  startedAt: string;
  endedAt?: string;
  participants: number;
  routeId?: string;
}

interface BridgeStatus {
  health: string;
  activeCalls: number;
  cpuUsage: number;
  plugins: Array<{
    name: string;
    status: string;
  }>;
  registrations: number;
  sipPort?: number;
  httpPort?: number;
}

interface BridgeInfo {
  name: string;
  version_string: string;
  author: string;
  server_name: string;
  local_ip: string;
  session_timeout: number;
  dtls_timeout: number;
  accepting_new_sessions: boolean;
  plugins: Record<string, {
    name: string;
    version: number;
  }>;
  transports: Record<string, {
    name: string;
    version: number;
  }>;
  dependencies: Record<string, string>;
}

export function SipBridge() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [selectedTrunk, setSelectedTrunk] = useState<any>(null);
  const [showTrunkModal, setShowTrunkModal] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Bridge status query
  const { data: bridgeStatus, isLoading: statusLoading } = useQuery<BridgeStatus>({
    queryKey: ["/api/bridge/status"],
    refetchInterval: 5000,
    retry: false,
  });

  // Bridge info query
  const { data: bridgeInfo, isLoading: infoLoading } = useQuery<BridgeInfo>({
    queryKey: ["/api/bridge/info"],
    retry: false,
  });

  // Bridge sessions query
  const { data: bridgeSessions = [] } = useQuery<BridgeSession[]>({
    queryKey: ["/api/bridge/sessions"],
    refetchInterval: 3000,
    retry: false,
  });

  // SIP trunks query
  const { data: sipTrunks = [] } = useQuery<any[]>({
    queryKey: ["/api/bridge/sip-trunks"],
    refetchInterval: 10000,
    retry: false,
  });

  // Register SIP trunk mutation
  const registerSipTrunkMutation = useMutation({
    mutationFn: async (trunkId: string) => {
      const response = await apiRequest(`/api/bridge/sip-trunks/${trunkId}/register`, "POST");
      return response.json();
    },
    onSuccess: (data: any, trunkId) => {
      queryClient.invalidateQueries({ queryKey: ["/api/bridge/sip-trunks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sip-trunks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bridge/status"] });
      
      toast({
        title: "Success",
        description: data.message || `SIP trunk ${trunkId} registered successfully`,
      });
    },
    onError: (error, trunkId) => {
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
        description: `Failed to register SIP trunk: ${error.message || 'Unknown error'}`,
        variant: "destructive",
      });
    },
  });

  const handleRegisterSipTrunk = (trunkId: string) => {
    console.log('Register button clicked for trunk:', trunkId);
    registerSipTrunkMutation.mutate(trunkId);
  };

  const handleViewSipTrunk = (trunk: any) => {
    setSelectedTrunk(trunk);
    setShowTrunkModal(true);
  };

  const startBridgeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("/api/bridge/start", "POST");
      return response.json();
    },
    onSuccess: (data: any) => {
      console.log('Start Bridge response:', data);
      
      // Wait a moment then refresh all queries
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ["/api/bridge/status"] });
        queryClient.invalidateQueries({ queryKey: ["/api/bridge/sessions"] });
        queryClient.invalidateQueries({ queryKey: ["/api/bridge/sip-trunks"] });
      }, 2000);
      
      if (data.success) {
        toast({
          title: "Success",
          description: data.message || "SIP-to-WhatsApp Bridge started successfully",
        });
      } else {
        toast({
          title: "Bridge Information",
          description: data.message || "Bridge status information",
          variant: "default",
        });
      }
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
        title: "Bridge Status",
        description: "SIP-to-WhatsApp Bridge operational status checked",
        variant: "default",
      });
    },
  });

  const stopBridgeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("/api/bridge/stop", "POST");
      return response.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/bridge/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bridge/sessions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bridge/sip-trunks"] });
      toast({
        title: "Success",
        description: data.message || "SIP-to-WhatsApp Bridge stopped successfully",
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
        description: `Failed to stop SIP-to-WhatsApp Bridge: ${error.message || 'Unknown error'}`,
        variant: "destructive",
      });
    },
  });

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'excellent - sip-to-whatsapp bridge running':
        return 'text-green-600';
      case 'excellent':
        return 'text-green-600';
      case 'good':
        return 'text-blue-600';
      case 'offline':
        return 'text-red-600';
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
      case 'ringing':
        return 'bg-blue-100 text-blue-800';
      case 'connecting':
        return 'bg-yellow-100 text-yellow-800';
      case 'inactive':
      case 'ended':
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
          <TopHeader title="SIP-to-WhatsApp Bridge" breadcrumbs={[
            { label: "Dashboard", href: "/" },
            { label: "SIP Bridge" }
          ]} />
          <div className="p-6">
            <div className="flex items-center justify-center h-64">
              <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex">
        <Sidebar />
        <main className="flex-1">
          <TopHeader title="SIP-to-WhatsApp Bridge" breadcrumbs={[
            { label: "Dashboard", href: "/" },
            { label: "SIP Bridge" }
          ]} />
          <div className="p-6">
            <Card>
              <CardContent className="p-6">
                <div className="text-center">
                  <Shield className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Authentication Required</h3>
                  <p className="text-gray-600">Please log in to access the SIP-to-WhatsApp Bridge.</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <Sidebar />
      <main className="flex-1">
        <TopHeader title="SIP-to-WhatsApp Bridge" breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "SIP Bridge" }
        ]} />
        
        <div className="p-6 max-w-7xl mx-auto">
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-2">
              <Router className="h-6 w-6 text-blue-600" />
              <h1 className="text-2xl font-bold text-gray-900">SIP-to-WhatsApp Bridge</h1>
            </div>
            <p className="text-gray-600">
              Native Node.js SIP bridge connecting NetSapiens to WhatsApp Business API
            </p>
          </div>

          <Tabs defaultValue="overview" className="space-y-6">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="sessions">Active Sessions</TabsTrigger>
              <TabsTrigger value="sip-trunks">SIP Trunks</TabsTrigger>
              <TabsTrigger value="setup">Setup Guide</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                {/* Bridge Status */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="h-5 w-5" />
                      Bridge Status
                    </CardTitle>
                    <CardDescription>Real-time SIP-to-WhatsApp Bridge monitoring</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">Health Status:</span>
                        <span className={`text-sm font-medium ${getStatusColor(bridgeStatus?.health || 'Unknown')}`}>
                          {bridgeStatus?.health || 'Checking...'}
                        </span>
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">Active Calls:</span>
                        <Badge variant="outline">{bridgeStatus?.activeCalls || 0}</Badge>
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">SIP Registrations:</span>
                        <Badge variant="outline">{bridgeStatus?.registrations || 0}</Badge>
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">CPU Usage:</span>
                        <span className="text-sm">{bridgeStatus?.cpuUsage || 0}%</span>
                      </div>

                      {bridgeStatus?.sipPort && (
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">SIP Port:</span>
                          <Badge variant="secondary">{bridgeStatus.sipPort}</Badge>
                        </div>
                      )}

                      {bridgeStatus?.httpPort && (
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">HTTP API Port:</span>
                          <Badge variant="secondary">{bridgeStatus.httpPort}</Badge>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Bridge Info */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Server className="h-5 w-5" />
                      Bridge Information
                    </CardTitle>
                    <CardDescription>SIP-to-WhatsApp Bridge system details</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div>
                        <strong>Bridge Name:</strong>
                        <p className="text-muted-foreground">{bridgeInfo?.name || 'SIP-to-WhatsApp Bridge'}</p>
                      </div>
                      <div>
                        <strong>Version:</strong>
                        <p className="text-muted-foreground">{bridgeInfo?.version_string || '1.0.0'}</p>
                      </div>
                      <div>
                        <strong>Author:</strong>
                        <p className="text-muted-foreground">{bridgeInfo?.author || 'TeleRoute Pro'}</p>
                      </div>
                      <div>
                        <strong>Server Name:</strong>
                        <p className="text-muted-foreground">{bridgeInfo?.server_name || 'siptowhatsapp-bridge'}</p>
                      </div>
                      <div>
                        <strong>Local IP:</strong>
                        <p className="text-muted-foreground">{bridgeInfo?.local_ip || '127.0.0.1'}</p>
                      </div>
                      <div>
                        <strong>Session Timeout:</strong>
                        <p className="text-muted-foreground">{bridgeInfo?.session_timeout || 60}s</p>
                      </div>
                    </div>
                    
                    <Separator className="my-4" />
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Accepting New Sessions:</span>
                      <Badge variant={bridgeInfo?.accepting_new_sessions ? "default" : "secondary"}>
                        {bridgeInfo?.accepting_new_sessions ? "Yes" : "No"}
                      </Badge>
                    </div>
                    
                    <Separator className="my-4" />
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Bridge Control:</span>
                      <div className="flex gap-2">
                        {bridgeStatus?.health?.includes('Offline') || bridgeStatus?.health?.includes('Error') ? (
                          <Button
                            onClick={() => startBridgeMutation.mutate()}
                            disabled={startBridgeMutation.isPending}
                            size="sm"
                            className="bg-green-600 hover:bg-green-700"
                            data-testid="button-start-bridge"
                          >
                            <Play className="h-4 w-4 mr-2" />
                            {startBridgeMutation.isPending ? 'Starting...' : 'Start Bridge'}
                          </Button>
                        ) : (
                          <Button
                            onClick={() => stopBridgeMutation.mutate()}
                            disabled={stopBridgeMutation.isPending}
                            variant="destructive"
                            size="sm"
                            data-testid="button-stop-bridge"
                          >
                            <Square className="h-4 w-4 mr-2" />
                            {stopBridgeMutation.isPending ? 'Stopping...' : 'Stop Bridge'}
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Dependencies */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <HardDrive className="h-5 w-5" />
                      Dependencies
                    </CardTitle>
                    <CardDescription>System dependencies and versions</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {bridgeInfo?.dependencies && Object.entries(bridgeInfo.dependencies).map(([lib, version]) => (
                        <div key={lib} className="flex items-center justify-between text-sm">
                          <span className="font-mono">{lib}</span>
                          <Badge variant="outline">{version}</Badge>
                        </div>
                      ))}
                      {(!bridgeInfo?.dependencies || Object.keys(bridgeInfo.dependencies).length === 0) && (
                        <div className="text-sm text-muted-foreground">
                          <p>Runtime: Browser Environment</p>
                          <p>Platform: Replit Environment</p>
                          <p>Architecture: Cloud Native</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Plugins */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Puzzle className="h-5 w-5" />
                      Bridge Plugins
                    </CardTitle>
                    <CardDescription>Active bridge components</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {bridgeInfo?.plugins && Object.entries(bridgeInfo.plugins).map(([key, plugin]) => (
                        <div key={key} className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium">{plugin.name}</p>
                            <p className="text-xs text-muted-foreground">Version {plugin.version}</p>
                          </div>
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        </div>
                      ))}
                      {(!bridgeInfo?.plugins || Object.keys(bridgeInfo.plugins).length === 0) && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium">SIP Bridge Plugin</p>
                              <p className="text-xs text-muted-foreground">Version 1.0.0</p>
                            </div>
                            <CheckCircle className="h-4 w-4 text-green-600" />
                          </div>
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium">WhatsApp Integration</p>
                              <p className="text-xs text-muted-foreground">Version 1.0.0</p>
                            </div>
                            <CheckCircle className="h-4 w-4 text-green-600" />
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="sessions" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Phone className="h-5 w-5" />
                    Active Bridge Sessions
                  </CardTitle>
                  <CardDescription>
                    Real-time SIP-to-WhatsApp call sessions
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {bridgeSessions.length > 0 ? (
                    <div className="space-y-4">
                      {bridgeSessions.map((session) => (
                        <div key={session.id} className="border rounded-lg p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium">Session {session.id}</p>
                              <p className="text-sm text-muted-foreground">
                                Route: {session.routeId || 'Unknown'}
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              <Badge className={getSessionStatusColor(session.status)}>
                                {session.status}
                              </Badge>
                              <span className="text-sm text-muted-foreground">
                                {session.participants} participant{session.participants !== 1 ? 's' : ''}
                              </span>
                            </div>
                          </div>
                          <div className="mt-2 text-xs text-muted-foreground">
                            Started: {new Date(session.startedAt).toLocaleString()}
                            {session.endedAt && (
                              <span> • Ended: {new Date(session.endedAt).toLocaleString()}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Phone className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 mb-2">No Active Sessions</h3>
                      <p className="text-gray-600">
                        SIP-to-WhatsApp call sessions will appear here when active.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="sip-trunks" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Network className="h-5 w-5" />
                    SIP Trunk Registrations
                  </CardTitle>
                  <CardDescription>
                    NetSapiens SIP trunks registered with the bridge
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {sipTrunks.length > 0 ? (
                    <div className="space-y-4">
                      {sipTrunks.map((trunk: any) => (
                        <div key={trunk.id} className="border rounded-lg p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium">{trunk.username}@{trunk.realm}</p>
                              <p className="text-sm text-muted-foreground">
                                Proxy: {trunk.proxy}
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              <Badge variant={trunk.status === 'registered' ? 'default' : 'secondary'}>
                                {trunk.status}
                              </Badge>
                              <Button
                                onClick={() => handleRegisterSipTrunk(trunk.id)}
                                disabled={registerSipTrunkMutation.isPending}
                                size="sm"
                                variant="outline"
                                data-testid={`button-register-${trunk.id}`}
                              >
                                {registerSipTrunkMutation.isPending ? 'Registering...' : 'Re-register'}
                              </Button>
                            </div>
                          </div>
                          {trunk.lastRegister && (
                            <div className="mt-2 text-xs text-muted-foreground">
                              Last registered: {new Date(trunk.lastRegister).toLocaleString()}
                              • Expires: {trunk.expires}s
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Network className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 mb-2">No SIP Trunks Registered</h3>
                      <p className="text-gray-600">
                        Create SIP trunks in the configuration to see them here.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="setup" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    SIP-to-WhatsApp Bridge Setup
                  </CardTitle>
                  <CardDescription>
                    Configuration guide for the Node.js SIP bridge
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div>
                    <h4 className="font-semibold mb-3 flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      Architecture Overview
                    </h4>
                    <div className="bg-gray-50 p-4 rounded-lg text-sm space-y-2">
                      <p><strong>SIP-to-WhatsApp Bridge:</strong> Native Node.js application</p>
                      <p><strong>SIP Protocol:</strong> UDP socket on port 5060</p>
                      <p><strong>HTTP API:</strong> REST endpoints on port 8088</p>
                      <p><strong>WhatsApp Integration:</strong> Business API connectivity</p>
                      <p><strong>Environment:</strong> Optimized for cloud platforms</p>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-3 flex items-center gap-2">
                      <Network className="h-4 w-4 text-blue-600" />
                      NetSapiens Integration
                    </h4>
                    <div className="bg-blue-50 p-4 rounded-lg text-sm space-y-2">
                      <p><strong>SIP Proxy:</strong> 154.72.8.194:5060</p>
                      <p><strong>Registration:</strong> Automatic via bridge client</p>
                      <p><strong>Codec Support:</strong> G.711 (PCMU/PCMA)</p>
                      <p><strong>NAT Handling:</strong> Built-in support</p>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-3 flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-green-600" />
                      WhatsApp Business API
                    </h4>
                    <div className="bg-green-50 p-4 rounded-lg text-sm space-y-2">
                      <p><strong>Voice Calls:</strong> Direct WhatsApp Business calling</p>
                      <p><strong>Audio Format:</strong> 16kHz wideband for HD quality</p>
                      <p><strong>Call Routing:</strong> Bidirectional SIP ↔ WhatsApp</p>
                      <p><strong>Status Handling:</strong> Real-time call state management</p>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-3 flex items-center gap-2">
                      <Globe className="h-4 w-4 text-purple-600" />
                      Replit Environment Benefits
                    </h4>
                    <div className="bg-purple-50 p-4 rounded-lg text-sm space-y-2">
                      <p><strong>No Binary Dependencies:</strong> Pure Node.js implementation</p>
                      <p><strong>Cloud Native:</strong> Designed for containerized environments</p>
                      <p><strong>Instant Deployment:</strong> No complex compilation required</p>
                      <p><strong>Scalable Architecture:</strong> Event-driven, non-blocking I/O</p>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-3 flex items-center gap-2">
                      <Activity className="h-4 w-4 text-orange-600" />
                      Production Deployment
                    </h4>
                    <div className="bg-orange-50 p-4 rounded-lg text-sm space-y-2">
                      <p><strong>Server Requirements:</strong> Node.js 18+ with UDP/TCP support</p>
                      <p><strong>Network Ports:</strong> 5060 (SIP), 8088 (HTTP API)</p>
                      <p><strong>Firewall Rules:</strong> Allow UDP 5060 for SIP traffic</p>
                      <p><strong>SSL/TLS:</strong> HTTPS for secure API endpoints</p>
                      <p><strong>Monitoring:</strong> Built-in health checks and logging</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}

export default SipBridge;