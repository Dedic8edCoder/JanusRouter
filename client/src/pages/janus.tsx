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
  RefreshCw
} from "lucide-react";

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

interface JanusInfo {
  janus: string;
  transaction: string;
  name: string;
  version: number;
  version_string: string;
  author: string;
  dependencies: Record<string, string>;
  transports: Record<string, {
    name: string;
    version: number;
  }>;
  plugins: Record<string, {
    name: string;
    version: number;
  }>;
  session_timeout: number;
  candidates_timeout: number;
  dtls_timeout: number;
  server_name: string;
  local_ip: string;
  public_ip: string;
  accepting_new_sessions: boolean;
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
  const [selectedTrunk, setSelectedTrunk] = useState<SipTrunkWithJanus | null>(null);
  const [showTrunkModal, setShowTrunkModal] = useState(false);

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

  const { data: janusInfo, isLoading: infoLoading } = useQuery<JanusInfo>({
    queryKey: ["/api/janus/info"],
    refetchInterval: 30000, // Refresh every 30 seconds (info changes less frequently)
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

  const handleViewSipTrunk = (trunk: any) => {
    setSelectedTrunk(trunk);
    setShowTrunkModal(true);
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
          {/* Gateway Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <Card data-testid="card-gateway-health">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Gateway Health</CardTitle>
                <Server className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold flex items-center gap-2">
                  {janusStatus?.health === 'Excellent' && <CheckCircle className="h-5 w-5 text-green-500" />}
                  {janusStatus?.health === 'Offline (Mock Mode)' && <AlertCircle className="h-5 w-5 text-yellow-500" />}
                  {!janusStatus?.health && <XCircle className="h-5 w-5 text-red-500" />}
                  <span className={getStatusColor(janusStatus?.health || 'Unknown')}>
                    {janusStatus?.health || 'Unknown'}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {janusInfo?.name || 'Janus WebRTC Gateway'}
                </p>
              </CardContent>
            </Card>

            <Card data-testid="card-active-calls">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{sessions?.length || 0}</div>
                <p className="text-xs text-muted-foreground">
                  WebRTC sessions active
                </p>
              </CardContent>
            </Card>

            <Card data-testid="card-sip-registrations">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">SIP Registrations</CardTitle>
                <Network className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {sipTrunks?.filter(t => t.janusStatus?.inJanus).length || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  of {sipTrunks?.length || 0} trunks registered
                </p>
              </CardContent>
            </Card>

            <Card data-testid="card-gateway-version">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Gateway Version</CardTitle>
                <Settings className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{janusInfo?.version || 'N/A'}</div>
                <p className="text-xs text-muted-foreground">
                  {janusInfo?.version_string || 'Version info unavailable'}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Main Content Tabs */}
          <Tabs defaultValue="overview" className="space-y-6">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
              <TabsTrigger value="plugins" data-testid="tab-plugins">Plugins</TabsTrigger>
              <TabsTrigger value="transports" data-testid="tab-transports">Transports</TabsTrigger>
              <TabsTrigger value="sessions" data-testid="tab-sessions">Sessions</TabsTrigger>
              <TabsTrigger value="sip-trunks" data-testid="tab-sip-trunks">SIP Trunks</TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Server Information */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Server className="h-5 w-5" />
                      Server Information
                    </CardTitle>
                    <CardDescription>Core gateway configuration and status</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <strong>Server Name:</strong>
                        <p className="text-muted-foreground">{janusInfo?.server_name || 'Unknown'}</p>
                      </div>
                      <div>
                        <strong>Version:</strong>
                        <p className="text-muted-foreground">{janusInfo?.version_string || 'Unknown'}</p>
                      </div>
                      <div>
                        <strong>Local IP:</strong>
                        <p className="text-muted-foreground">{janusInfo?.local_ip || 'Unknown'}</p>
                      </div>
                      <div>
                        <strong>Public IP:</strong>
                        <p className="text-muted-foreground">{janusInfo?.public_ip || 'Unknown'}</p>
                      </div>
                      <div>
                        <strong>Session Timeout:</strong>
                        <p className="text-muted-foreground">{janusInfo?.session_timeout || 0}s</p>
                      </div>
                      <div>
                        <strong>DTLS Timeout:</strong>
                        <p className="text-muted-foreground">{janusInfo?.dtls_timeout || 0}ms</p>
                      </div>
                    </div>
                    
                    <Separator />
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Accepting New Sessions:</span>
                      <Badge variant={janusInfo?.accepting_new_sessions ? "default" : "secondary"}>
                        {janusInfo?.accepting_new_sessions ? "Yes" : "No"}
                      </Badge>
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
                    <CardDescription>System libraries and versions</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {janusInfo?.dependencies && Object.entries(janusInfo.dependencies).map(([lib, version]) => (
                        <div key={lib} className="flex items-center justify-between text-sm">
                          <span className="font-mono">{lib}</span>
                          <Badge variant="outline">{version}</Badge>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Plugins Tab */}
            <TabsContent value="plugins" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Puzzle className="h-5 w-5" />
                    Loaded Plugins
                  </CardTitle>
                  <CardDescription>Available Janus plugins and their capabilities</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {janusInfo?.plugins && Object.entries(janusInfo.plugins).map(([pluginId, plugin]) => (
                      <Card key={pluginId} className="relative">
                        <CardHeader className="pb-3">
                          <div className="flex items-center justify-between">
                            <CardTitle className="text-sm">{plugin.name}</CardTitle>
                            <Badge variant="default">v{plugin.version}</Badge>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="text-xs text-muted-foreground space-y-1">
                            <p><strong>Plugin ID:</strong> {pluginId}</p>
                            {pluginId === 'janus.plugin.sip' && (
                              <p className="text-green-600">✓ SIP Gateway Ready</p>
                            )}
                            {pluginId === 'janus.plugin.videoroom' && (
                              <p className="text-blue-600">✓ Video Conferencing</p>
                            )}
                            {pluginId === 'janus.plugin.streaming' && (
                              <p className="text-purple-600">✓ Media Streaming</p>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Transports Tab */}
            <TabsContent value="transports" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Globe className="h-5 w-5" />
                    Transport Modules
                  </CardTitle>
                  <CardDescription>Network transport protocols and their status</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {janusInfo?.transports && Object.entries(janusInfo.transports).map(([transportId, transport]) => (
                      <Card key={transportId}>
                        <CardHeader className="pb-3">
                          <div className="flex items-center justify-between">
                            <CardTitle className="text-sm">{transport.name}</CardTitle>
                            <Badge variant="default">v{transport.version}</Badge>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="text-xs text-muted-foreground space-y-1">
                            <p><strong>Transport ID:</strong> {transportId}</p>
                            {transportId.includes('http') && (
                              <>
                                <p className="text-green-600">✓ HTTP/HTTPS API Available</p>
                                <p>Port: 8088 (HTTP), 8188 (HTTPS)</p>
                              </>
                            )}
                            {transportId.includes('websockets') && (
                              <>
                                <p className="text-blue-600">✓ WebSocket Support</p>
                                <p>Real-time bidirectional communication</p>
                              </>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Sessions Tab */}
            <TabsContent value="sessions" className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold">Active WebRTC Sessions</h3>
                  <p className="text-sm text-muted-foreground">
                    Real-time WebRTC communication sessions
                  </p>
                </div>
                <Button onClick={handleCreateSession} disabled={createSessionMutation.isPending} data-testid="button-create-session">
                  {createSessionMutation.isPending ? (
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Activity className="h-4 w-4 mr-2" />
                  )}
                  Create Session
                </Button>
              </div>

              {sessions.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                    <Activity className="h-12 w-12 text-muted-foreground mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Active Sessions</h3>
                    <p className="text-sm text-muted-foreground mb-4 max-w-md">
                      No WebRTC sessions are currently active. Sessions are created when calls are initiated through call routes.
                    </p>
                    <Button onClick={handleCreateSession} disabled={createSessionMutation.isPending}>
                      Create Test Session
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {sessions.map((session) => (
                    <Card key={session.id} data-testid={`card-session-${session.id}`}>
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-sm">Session {session.id}</CardTitle>
                          <div className="flex items-center gap-2">
                            <Badge className={getSessionStatusColor(session.status)}>
                              {session.status}
                            </Badge>
                            <Button
                              size="sm" 
                              variant="outline" 
                              onClick={() => handleDestroySession(session.id)}
                              disabled={destroySessionMutation.isPending}
                              data-testid={`button-destroy-session-${session.id}`}
                            >
                              End Session
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <strong>Started:</strong>
                            <p className="text-muted-foreground">
                              {new Date(session.startedAt).toLocaleString()}
                            </p>
                          </div>
                          <div>
                            <strong>Participants:</strong>
                            <p className="text-muted-foreground">{session.participants}</p>
                          </div>
                          {session.routeId && (
                            <div className="col-span-2">
                              <strong>Call Route:</strong>
                              <p className="text-muted-foreground font-mono text-xs">{session.routeId}</p>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* SIP Trunks Tab */}
            <TabsContent value="sip-trunks" className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold">SIP Trunk Registrations</h3>
                <p className="text-sm text-muted-foreground">
                  NetSapiens SIP trunks registered with Janus Gateway
                </p>
              </div>

              {sipTrunks.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                    <Network className="h-12 w-12 text-muted-foreground mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No SIP Trunks</h3>
                    <p className="text-sm text-muted-foreground">
                      No SIP trunks have been configured yet. Create SIP trunks to enable call routing.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {sipTrunks.map((trunk) => (
                    <Card key={trunk.id} data-testid={`card-sip-trunk-${trunk.id}`}>
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <div>
                            <CardTitle className="text-sm">{trunk.name}</CardTitle>
                            <CardDescription>{trunk.aor}</CardDescription>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={trunk.janusStatus?.inJanus ? "default" : "secondary"}>
                              {trunk.janusStatus?.status || 'not_registered'}
                            </Badge>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <strong>Status:</strong>
                              <p className="text-muted-foreground">{trunk.status}</p>
                            </div>
                            <div>
                              <strong>In Janus:</strong>
                              <p className={trunk.janusStatus?.inJanus ? 'text-green-600' : 'text-red-600'}>
                                {trunk.janusStatus?.inJanus ? 'Yes' : 'No'}
                              </p>
                            </div>
                          </div>
                          
                          <div className="flex gap-2">
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => handleViewSipTrunk(trunk)}
                              data-testid={`button-view-trunk-${trunk.id}`}
                            >
                              View Details
                            </Button>
                            {!trunk.janusStatus?.inJanus && (
                              <Button 
                                size="sm"
                                onClick={() => handleRegisterSipTrunk(trunk.id)}
                                disabled={registerSipTrunkMutation.isPending}
                                data-testid={`button-register-trunk-${trunk.id}`}
                              >
                                {registerSipTrunkMutation.isPending ? (
                                  <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
                                ) : null}
                                Register
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}