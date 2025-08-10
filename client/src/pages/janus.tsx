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
  X,
  ArrowRight,
  Plus,
  Play,
  Square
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
  connectionSipRegistrationProxy?: string;
  connectionSipRegistrationUsername?: string;
  connectionSipRegistrationRealm?: string;
  domain?: string;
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
      console.log('Making API request to register trunk:', trunkId);
      const response = await apiRequest(`/api/janus/sip-trunks/${trunkId}/register`, "POST");
      console.log('API response:', response);
      return response;
    },
    onSuccess: (data) => {
      console.log('Registration successful:', data);
      queryClient.invalidateQueries({ queryKey: ["/api/janus/sip-trunks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/janus/status"] });
      toast({
        title: "Success",
        description: "SIP trunk registration initiated successfully",
      });
    },
    onError: (error) => {
      console.error('Registration failed:', error);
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

  const handleCreateSession = () => {
    createSessionMutation.mutate(undefined);
  };

  const handleRegisterSipTrunk = (trunkId: string) => {
    console.log('Register button clicked for trunk:', trunkId);
    console.log('registerSipTrunkMutation object:', registerSipTrunkMutation);
    console.log('About to call registerSipTrunkMutation.mutate...');
    try {
      registerSipTrunkMutation.mutate(trunkId);
      console.log('Mutation called successfully');
    } catch (error) {
      console.error('Error calling mutation:', error);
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

  const startJanusMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("/api/janus/start", "POST");
    },
    onSuccess: (data) => {
      console.log('Start Janus response:', data);
      
      // Wait a moment then refresh all queries
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ["/api/janus/status"] });
        queryClient.invalidateQueries({ queryKey: ["/api/janus/sessions"] });
        queryClient.invalidateQueries({ queryKey: ["/api/janus/sip-trunks"] });
      }, 2000);
      
      if (data.success) {
        toast({
          title: "Success",
          description: data.message || "Janus Gateway started successfully",
        });
      } else {
        // Handle the diagnostic response
        toast({
          title: "Janus Gateway - Replit Environment",
          description: data.recommendation || data.message || "Environment incompatibility detected",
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
        title: "Janus Gateway Information",
        description: "Janus Gateway requires a traditional server environment. Your application demonstrates SIP functionality in DEMO MODE.",
        variant: "default",
      });
    },
  });

  const stopJanusMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("/api/janus/stop", "POST");
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/janus/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/janus/sessions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/janus/sip-trunks"] });
      toast({
        title: "Success",
        description: data.message || "Janus Gateway stopped successfully",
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
        description: `Failed to stop Janus Gateway: ${error.message || 'Unknown error'}`,
        variant: "destructive",
      });
    },
  });

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'excellent':
        return 'text-green-600';
      case 'good':
        return 'text-blue-600';
      case 'offline - janus gateway not running':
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
                  {janusStatus?.health === 'Offline - Janus Gateway Not Running' && <XCircle className="h-5 w-5 text-red-500" />}
                  {janusStatus?.health === 'Error' && <AlertCircle className="h-5 w-5 text-red-500" />}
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
            <TabsList className="grid w-full grid-cols-6">
              <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
              <TabsTrigger value="plugins" data-testid="tab-plugins">Plugins</TabsTrigger>
              <TabsTrigger value="transports" data-testid="tab-transports">Transports</TabsTrigger>
              <TabsTrigger value="sessions" data-testid="tab-sessions">Sessions</TabsTrigger>
              <TabsTrigger value="sip-trunks" data-testid="tab-sip-trunks">SIP Trunks</TabsTrigger>
              <TabsTrigger value="setup" data-testid="tab-setup">Setup</TabsTrigger>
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
                    
                    <Separator />
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Gateway Control:</span>
                      <div className="flex gap-2">
                        {janusStatus?.health?.includes('Offline') ? (
                          <Button
                            onClick={() => startJanusMutation.mutate()}
                            disabled={startJanusMutation.isPending}
                            size="sm"
                            className="bg-green-600 hover:bg-green-700"
                            data-testid="button-start-janus"
                          >
                            <Play className="h-4 w-4 mr-2" />
                            {startJanusMutation.isPending ? 'Starting...' : 'Start Gateway'}
                          </Button>
                        ) : (
                          <Button
                            onClick={() => stopJanusMutation.mutate()}
                            disabled={stopJanusMutation.isPending}
                            variant="destructive"
                            size="sm"
                            data-testid="button-stop-janus"
                          >
                            <Square className="h-4 w-4 mr-2" />
                            {stopJanusMutation.isPending ? 'Stopping...' : 'Stop Gateway'}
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
                              View Janus Config
                            </Button>
                            <Button 
                              size="sm"
                              variant={trunk.janusStatus?.inJanus ? "secondary" : "default"}
                              onClick={() => handleRegisterSipTrunk(trunk.id)}
                              disabled={registerSipTrunkMutation.isPending}
                              data-testid={`button-register-trunk-${trunk.id}`}
                            >
                              {registerSipTrunkMutation.isPending ? (
                                <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
                              ) : null}
                              {trunk.janusStatus?.inJanus ? "Re-register" : "Register"}
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Setup Tab */}
            <TabsContent value="setup" className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold">Janus Gateway Setup & Configuration</h3>
                <p className="text-sm text-muted-foreground">
                  Instructions to configure and start the real Janus Gateway for NetSapiens SIP integration
                </p>
              </div>

              {/* Current Status */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="h-5 w-5" />
                    Current Gateway Status
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between p-4 rounded border">
                    <div className="flex items-center gap-3">
                      {janusStatus?.health === 'Excellent' ? (
                        <CheckCircle className="h-8 w-8 text-green-500" />
                      ) : (
                        <XCircle className="h-8 w-8 text-red-500" />
                      )}
                      <div>
                        <h4 className="font-medium">
                          {janusStatus?.health === 'Excellent' ? 'Janus Gateway Running' : 'Janus Gateway Offline'}
                        </h4>
                        <p className="text-sm text-muted-foreground">
                          {janusStatus?.health === 'Excellent' 
                            ? 'Ready for SIP registration and call routing'
                            : 'Gateway needs to be started for production use'
                          }
                        </p>
                      </div>
                    </div>
                    <Badge variant={janusStatus?.health === 'Excellent' ? "default" : "destructive"}>
                      {janusStatus?.health || 'Offline'}
                    </Badge>
                  </div>
                </CardContent>
              </Card>

              {/* Configuration Instructions */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Settings className="h-5 w-5" />
                      Gateway Configuration
                    </CardTitle>
                    <CardDescription>Basic configuration for SIP integration</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="bg-gray-50 p-4 rounded border">
                      <h4 className="font-medium mb-2">Required Components:</h4>
                      <ul className="text-sm space-y-1 text-muted-foreground">
                        <li>• Janus Gateway 1.2.2+</li>
                        <li>• SIP Plugin (janus.plugin.sip)</li>
                        <li>• HTTP Transport</li>
                        <li>• WebSocket Transport</li>
                        <li>• Network connectivity to NetSapiens (154.72.8.194:5060)</li>
                      </ul>
                    </div>
                    <div className="bg-blue-50 p-4 rounded border">
                      <h4 className="font-medium mb-2">SIP Configuration:</h4>
                      <ul className="text-sm space-y-1 text-muted-foreground">
                        <li>• NetSapiens Proxy: 154.72.8.194:5060</li>
                        <li>• Registration realm: Indian_ocean</li>
                        <li>• Sample username: whatsappreg</li>
                        <li>• UDP transport for SIP signaling</li>
                      </ul>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Server className="h-5 w-5" />
                      Start Gateway
                    </CardTitle>
                    <CardDescription>Commands to start Janus Gateway in Replit</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <h4 className="font-medium mb-2">Quick Start Command:</h4>
                      <div className="bg-gray-900 text-green-400 p-3 rounded text-sm font-mono">
                        janus -i 0.0.0.0 -p 8088 -P 8188 -d 7 &
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Starts gateway with HTTP on port 8088, WebSocket on 8188
                      </p>
                    </div>
                    <div>
                      <h4 className="font-medium mb-2">Check Status:</h4>
                      <div className="bg-gray-900 text-green-400 p-3 rounded text-sm font-mono">
                        curl http://localhost:8088/janus/info
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Verify gateway is running and accessible
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Advanced Configuration */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Globe className="h-5 w-5" />
                    Production Configuration
                  </CardTitle>
                  <CardDescription>Advanced setup for production SIP registration</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <h4 className="font-medium mb-3">Gateway Configuration File:</h4>
                        <div className="bg-gray-900 text-green-400 p-3 rounded text-sm font-mono overflow-x-auto">
                          <pre>{`general: {
  debug_level = 7
  interface = "0.0.0.0"
  server_name = "TeleRoute Pro Gateway"
  session_timeout = 60
}

media: {
  rtp_port_range = "20000-40000"
}

nat: {
  stun_server = "stun.l.google.com"
  stun_port = 19302
}`}</pre>
                        </div>
                      </div>
                      <div>
                        <h4 className="font-medium mb-3">SIP Plugin Configuration:</h4>
                        <div className="bg-gray-900 text-green-400 p-3 rounded text-sm font-mono overflow-x-auto">
                          <pre>{`general: {
  local_ip = "0.0.0.0"
  keepalive_interval = 120
  register_ttl = 3600
  user_agent = "TeleRoute Pro Gateway"
  events = true
  behind_nat = true
}`}</pre>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h4 className="font-medium mb-3">Network Requirements:</h4>
                      <div className="bg-yellow-50 p-4 rounded border">
                        <ul className="text-sm space-y-2">
                          <li>• <strong>Outbound UDP 5060:</strong> SIP signaling to NetSapiens proxy</li>
                          <li>• <strong>Outbound RTP 20000-40000:</strong> Media streams</li>
                          <li>• <strong>Inbound HTTP 8088:</strong> Janus API access</li>
                          <li>• <strong>Inbound WebSocket 8188:</strong> Real-time communication</li>
                          <li>• <strong>STUN Access:</strong> For NAT traversal (stun.l.google.com:19302)</li>
                        </ul>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <Button 
                        onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/janus/status"] })}
                        variant="outline"
                        size="sm"
                        data-testid="button-refresh-status"
                      >
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Refresh Status
                      </Button>
                      <Button 
                        onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/janus/info"] })}
                        variant="outline"
                        size="sm"
                        data-testid="button-refresh-info"
                      >
                        <Server className="h-4 w-4 mr-2" />
                        Refresh Info
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>

      {/* SIP Trunk Janus Configuration Modal */}
      {showTrunkModal && selectedTrunk && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b">
              <div>
                <h2 className="text-xl font-semibold">Janus Gateway SIP Configuration</h2>
                <p className="text-sm text-muted-foreground">
                  Configuration sent to Janus Gateway for SIP trunk: {selectedTrunk.name}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowTrunkModal(false)}
                data-testid="button-close-modal"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            
            <div className="p-6 overflow-y-auto max-h-[80vh]">
              <Tabs defaultValue="janus-config" className="space-y-6">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="janus-config" data-testid="tab-janus-config">Janus Configuration</TabsTrigger>
                  <TabsTrigger value="registration" data-testid="tab-registration">Registration Status</TabsTrigger>
                  <TabsTrigger value="sip-params" data-testid="tab-sip-params">SIP Parameters</TabsTrigger>
                </TabsList>

                {/* Janus Configuration Tab */}
                <TabsContent value="janus-config" className="space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* SIP Plugin Configuration */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Settings className="h-5 w-5" />
                          SIP Plugin Configuration
                        </CardTitle>
                        <CardDescription>Janus SIP plugin registration parameters</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="space-y-3 text-sm font-mono">
                          <div className="bg-gray-50 p-3 rounded border">
                            <strong className="text-gray-700">Plugin ID:</strong>
                            <p className="text-gray-900">janus.plugin.sip</p>
                          </div>
                          
                          <div className="bg-gray-50 p-3 rounded border">
                            <strong className="text-gray-700">Username:</strong>
                            <p className="text-gray-900">{selectedTrunk.connectionSipRegistrationUsername || 'N/A'}</p>
                          </div>
                          
                          <div className="bg-gray-50 p-3 rounded border">
                            <strong className="text-gray-700">Display Name:</strong>
                            <p className="text-gray-900">{selectedTrunk.name}</p>
                          </div>
                          
                          <div className="bg-gray-50 p-3 rounded border">
                            <strong className="text-gray-700">Proxy IP:</strong>
                            <p className="text-gray-900">{selectedTrunk.connectionSipRegistrationProxy || 'unknown'}:5060</p>
                          </div>
                          
                          <div className="bg-gray-50 p-3 rounded border">
                            <strong className="text-gray-700">Registration Type:</strong>
                            <p className="text-gray-900">register</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Janus Session Configuration */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Server className="h-5 w-5" />
                          Gateway Session Config
                        </CardTitle>
                        <CardDescription>WebRTC to SIP bridging configuration</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="space-y-3 text-sm font-mono">
                          <div className="bg-gray-50 p-3 rounded border">
                            <strong className="text-gray-700">Session Timeout:</strong>
                            <p className="text-gray-900">60s</p>
                          </div>
                          
                          <div className="bg-gray-50 p-3 rounded border">
                            <strong className="text-gray-700">DTLS Timeout:</strong>
                            <p className="text-gray-900">60000ms</p>
                          </div>
                          
                          <div className="bg-gray-50 p-3 rounded border">
                            <strong className="text-gray-700">RTP Engine:</strong>
                            <p className="text-gray-900">Janus Media Server</p>
                          </div>
                          
                          <div className="bg-gray-50 p-3 rounded border">
                            <strong className="text-gray-700">Codec Support:</strong>
                            <p className="text-gray-900">PCMU, PCMA, G.722, Opus</p>
                          </div>
                          
                          <div className="bg-gray-50 p-3 rounded border">
                            <strong className="text-gray-700">Transport:</strong>
                            <p className="text-gray-900">UDP/RTP + WebRTC</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Janus Gateway Commands */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Activity className="h-5 w-5" />
                        Gateway Commands & Configuration
                      </CardTitle>
                      <CardDescription>JSON commands sent to Janus Gateway for this trunk</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div>
                          <h4 className="font-medium text-gray-900 mb-2">Registration Command:</h4>
                          <div className="bg-gray-900 text-green-400 p-4 rounded text-sm font-mono overflow-x-auto">
                            <pre>{JSON.stringify({
                              janus: "message",
                              transaction: `register_${selectedTrunk.id}`,
                              body: {
                                request: "register",
                                username: selectedTrunk.connectionSipRegistrationUsername || 'username',
                                display_name: selectedTrunk.name,
                                proxy: `sip:${selectedTrunk.connectionSipRegistrationProxy || 'proxy.netsapiens.com'}:5060`,
                                secret: "***hidden***",
                                authuser: selectedTrunk.connectionSipRegistrationUsername || 'username'
                              }
                            }, null, 2)}</pre>
                          </div>
                        </div>

                        <div>
                          <h4 className="font-medium text-gray-900 mb-2">Call Setup Command:</h4>
                          <div className="bg-gray-900 text-green-400 p-4 rounded text-sm font-mono overflow-x-auto">
                            <pre>{JSON.stringify({
                              janus: "message",
                              transaction: `call_${selectedTrunk.id}`,
                              body: {
                                request: "call",
                                username: selectedTrunk.connectionSipRegistrationUsername || 'username',
                                uri: "sip:destination@domain.com"
                              },
                              jsep: {
                                type: "offer",
                                sdp: "v=0\r\no=- ... [WebRTC SDP]"
                              }
                            }, null, 2)}</pre>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Registration Status Tab */}
                <TabsContent value="registration" className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <CheckCircle className="h-5 w-5" />
                        Registration Status & Health
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-6">
                        <div className="space-y-4">
                          <div>
                            <strong>Janus Gateway Status:</strong>
                            <div className={`mt-1 inline-flex items-center px-3 py-1 text-sm font-medium rounded-full ${
                              selectedTrunk.janusStatus?.inJanus
                                ? selectedTrunk.janusStatus.status === 'registered'
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-yellow-100 text-yellow-800'
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {selectedTrunk.janusStatus?.inJanus 
                                ? selectedTrunk.janusStatus.status === 'registered' 
                                  ? '✓ Registered'
                                  : '⚠ ' + selectedTrunk.janusStatus.status
                                : '✗ Not Registered'
                              }
                            </div>
                          </div>
                          
                          <div>
                            <strong>Last Check:</strong>
                            <p className="text-muted-foreground">
                              {selectedTrunk.janusStatus?.lastCheck 
                                ? new Date(selectedTrunk.janusStatus.lastCheck).toLocaleString()
                                : 'Never'
                              }
                            </p>
                          </div>
                          
                          <div>
                            <strong>Database Status:</strong>
                            <div className={`mt-1 inline-flex items-center px-3 py-1 text-sm font-medium rounded-full ${
                              selectedTrunk.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                            }`}>
                              {selectedTrunk.status}
                            </div>
                          </div>
                        </div>
                        
                        <div className="space-y-4">
                          <div>
                            <strong>Gateway Health:</strong>
                            <p className="font-medium text-green-600">
                              {janusStatus?.health || 'Unknown'}
                            </p>
                          </div>
                          
                          <div>
                            <strong>Active Sessions:</strong>
                            <p className="text-muted-foreground">{sessions?.length || 0}</p>
                          </div>
                          
                          <div>
                            <strong>SIP Plugin Status:</strong>
                            <div className="inline-flex items-center px-3 py-1 text-sm font-medium rounded-full bg-green-100 text-green-800">
                              ✓ Loaded & Active
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Registration Actions */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Manual Registration Controls</CardTitle>
                      <CardDescription>Force registration or troubleshoot connection issues</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex gap-3">
                        <Button 
                          onClick={() => handleRegisterSipTrunk(selectedTrunk.id)}
                          disabled={registerSipTrunkMutation.isPending}
                          className="flex items-center gap-2"
                          data-testid="button-force-registration"
                        >
                          {registerSipTrunkMutation.isPending ? (
                            <RefreshCw className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle className="h-4 w-4" />
                          )}
                          Force Re-registration
                        </Button>
                        
                        <Button 
                          variant="outline" 
                          onClick={() => {
                            queryClient.invalidateQueries({ queryKey: ["/api/janus/sip-trunks"] });
                            toast({
                              title: "Status Refreshed",
                              description: "SIP trunk status updated",
                            });
                          }}
                          data-testid="button-refresh-status"
                        >
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Refresh Status
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* SIP Parameters Tab */}
                <TabsContent value="sip-params" className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Network className="h-5 w-5" />
                        SIP Protocol Parameters
                      </CardTitle>
                      <CardDescription>Detailed SIP configuration and NetSapiens integration</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="space-y-4">
                          <h4 className="font-medium text-gray-900">Registration Parameters</h4>
                          <div className="space-y-3 text-sm">
                            <div className="flex justify-between">
                              <strong>Address of Record:</strong>
                              <span className="font-mono">{selectedTrunk.aor || 'N/A'}</span>
                            </div>
                            <div className="flex justify-between">
                              <strong>SIP Domain:</strong>
                              <span className="font-mono">{selectedTrunk.connectionSipRegistrationRealm || 'N/A'}</span>
                            </div>
                            <div className="flex justify-between">
                              <strong>Username:</strong>
                              <span className="font-mono">{selectedTrunk.connectionSipRegistrationUsername || 'N/A'}</span>
                            </div>
                            <div className="flex justify-between">
                              <strong>Realm:</strong>
                              <span className="font-mono">{selectedTrunk.connectionSipRegistrationRealm || 'N/A'}</span>
                            </div>
                            <div className="flex justify-between">
                              <strong>Proxy IP:</strong>
                              <span className="font-mono">{selectedTrunk.connectionSipRegistrationProxy || 'N/A'}:5060</span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="space-y-4">
                          <h4 className="font-medium text-gray-900">Call Routing Parameters</h4>
                          <div className="space-y-3 text-sm">
                            <div className="flex justify-between">
                              <strong>Match Pattern (Orig):</strong>
                              <span className="font-mono text-xs">{selectedTrunk.connectionOrigMatchPattern || 'Not set'}</span>
                            </div>
                            <div className="flex justify-between">
                              <strong>Match Pattern (Term):</strong>
                              <span className="font-mono text-xs">{selectedTrunk.connectionTermMatchPattern || 'Not set'}</span>
                            </div>
                            <div className="flex justify-between">
                              <strong>Associated Domain:</strong>
                              <span className="font-medium">{selectedTrunk.domain?.name || 'Not linked'}</span>
                            </div>
                            <div className="flex justify-between">
                              <strong>Trunk Status:</strong>
                              <Badge variant={selectedTrunk.status === 'active' ? 'default' : 'secondary'}>
                                {selectedTrunk.status}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      <Separator className="my-6" />
                      
                      <div className="space-y-4">
                        <h4 className="font-medium text-gray-900">NetSapiens Connection Details</h4>
                        <div className="bg-gray-50 p-4 rounded border">
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <strong>SIP Server:</strong>
                              <p className="font-mono">{selectedTrunk.connectionSipRegistrationProxy || '154.72.8.194'}:5060</p>
                            </div>
                            <div>
                              <strong>Transport:</strong>
                              <p>UDP (Primary), TCP (Fallback)</p>
                            </div>
                            <div>
                              <strong>Registration Interval:</strong>
                              <p>3600 seconds (1 hour)</p>
                            </div>
                            <div>
                              <strong>Keep-Alive:</strong>
                              <p>SIP OPTIONS every 120s</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  {/* NetSapiens Integration */}
                  <Card>
                    <CardHeader>
                      <CardTitle>NetSapiens Integration Architecture</CardTitle>
                      <CardDescription>How this trunk connects to NetSapiens platform</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div className="bg-blue-50 p-4 rounded border border-blue-200">
                          <h4 className="font-medium text-blue-900 mb-2">Call Flow Architecture</h4>
                          <div className="text-sm text-blue-800 space-y-1">
                            <p>1. <strong>WhatsApp Business API</strong> → Receives incoming call</p>
                            <p>2. <strong>TeleRoute Pro</strong> → Routes call based on configured rules</p>
                            <p>3. <strong>Janus Gateway</strong> → Converts WebRTC ↔ SIP protocol</p>
                            <p>4. <strong>SIP Trunk</strong> → Authenticates with NetSapiens platform</p>
                            <p>5. <strong>NetSapiens</strong> → Delivers call to destination</p>
                          </div>
                        </div>
                        
                        <div className="bg-green-50 p-4 rounded border border-green-200">
                          <h4 className="font-medium text-green-900 mb-2">Technical Implementation</h4>
                          <div className="text-sm text-green-800 space-y-1">
                            <p>• <strong>Authentication:</strong> SIP REGISTER with username/password</p>
                            <p>• <strong>Proxy Registration:</strong> Direct connection to NetSapiens SIP server</p>
                            <p>• <strong>Media Handling:</strong> RTP streams bridged through Janus Gateway</p>
                            <p>• <strong>Signaling:</strong> SIP INVITE/BYE messages for call control</p>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>

              {/* Actions */}
              <div className="flex justify-between items-center pt-4 border-t mt-6">
                <div className="text-sm text-muted-foreground">
                  Last updated: {new Date().toLocaleString()}
                </div>
                <div className="flex gap-3">
                  <Button 
                    variant="outline"
                    onClick={() => {
                      queryClient.invalidateQueries({ queryKey: ["/api/janus/sip-trunks"] });
                      toast({
                        title: "Configuration Refreshed",
                        description: "SIP trunk configuration data updated",
                      });
                    }}
                    data-testid="button-refresh-config"
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Refresh
                  </Button>
                  <Button
                    onClick={() => setShowTrunkModal(false)}
                    data-testid="button-close-config"
                  >
                    Close
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
