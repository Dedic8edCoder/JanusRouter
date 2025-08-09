import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { CheckCircle, XCircle, RefreshCw, AlertTriangle, Server, Network } from "lucide-react";

interface BulkSyncResult {
  trunkId: string;
  trunkName: string;
  domainName?: string;
  success: boolean;
  error?: string;
  janusConnected: boolean;
}

interface BulkSyncResponse {
  message: string;
  totalTrunks: number;
  successCount: number;
  failureCount: number;
  janusConnected: boolean;
  results: BulkSyncResult[];
  timestamp: string;
}

interface BulkSyncModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  sipTrunksCount: number;
}

export function BulkSyncModal({ isOpen, onOpenChange, sipTrunksCount }: BulkSyncModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [syncResults, setSyncResults] = useState<BulkSyncResponse | null>(null);

  const bulkSyncMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("/api/janus/sip-trunks/sync-all", "POST");
      return response as BulkSyncResponse;
    },
    onSuccess: (data) => {
      setSyncResults(data);
      queryClient.invalidateQueries({ queryKey: ["/api/janus/sip-trunks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/janus/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sip-trunks"] });
      
      if (data.successCount > 0) {
        toast({
          title: "Synchronization Completed",
          description: `Successfully synchronized ${data.successCount} of ${data.totalTrunks} SIP trunks`,
        });
      } else {
        toast({
          title: "Synchronization Issues",
          description: `${data.failureCount} trunks failed to synchronize. Check results for details.`,
          variant: "destructive",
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
        title: "Synchronization Failed",
        description: "Failed to start bulk synchronization process",
        variant: "destructive",
      });
    },
  });

  const handleSync = () => {
    setSyncResults(null);
    bulkSyncMutation.mutate();
  };

  const handleClose = () => {
    setSyncResults(null);
    onOpenChange(false);
  };

  const progressPercentage = syncResults 
    ? Math.round((syncResults.successCount / syncResults.totalTrunks) * 100)
    : 0;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Network className="h-5 w-5" />
            Bulk SIP Trunk Synchronization
          </DialogTitle>
          <DialogDescription>
            Synchronize all SIP trunks in the database with Janus Gateway for automated registration
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Synchronization Overview</CardTitle>
              <CardDescription>
                This will register all {sipTrunksCount} SIP trunks with the Janus Gateway using their NetSapiens credentials
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Total SIP Trunks:</span>
                <Badge variant="outline">{sipTrunksCount}</Badge>
              </div>
              
              {!syncResults && !bulkSyncMutation.isPending && (
                <Button 
                  onClick={handleSync}
                  className="w-full"
                  data-testid="button-start-sync"
                >
                  <Server className="h-4 w-4 mr-2" />
                  Start Synchronization
                </Button>
              )}

              {bulkSyncMutation.isPending && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span className="text-sm">Synchronizing SIP trunks...</span>
                  </div>
                  <Progress value={undefined} className="w-full" />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Results */}
          {syncResults && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {syncResults.successCount === syncResults.totalTrunks ? (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  ) : syncResults.failureCount > 0 ? (
                    <AlertTriangle className="h-5 w-5 text-yellow-500" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-500" />
                  )}
                  Synchronization Results
                </CardTitle>
                <CardDescription>
                  Completed at {new Date(syncResults.timestamp).toLocaleString()}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">{syncResults.successCount}</div>
                    <div className="text-sm text-muted-foreground">Successful</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-red-600">{syncResults.failureCount}</div>
                    <div className="text-sm text-muted-foreground">Failed</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold">{syncResults.totalTrunks}</div>
                    <div className="text-sm text-muted-foreground">Total</div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Success Rate</span>
                    <span>{progressPercentage}%</span>
                  </div>
                  <Progress value={progressPercentage} className="w-full" />
                </div>

                <div className="flex items-center justify-between p-3 rounded border">
                  <span className="text-sm font-medium">Janus Gateway Status:</span>
                  <Badge variant={syncResults.janusConnected ? "default" : "destructive"}>
                    {syncResults.janusConnected ? "Connected" : "Offline"}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Detailed Results */}
          {syncResults && syncResults.results.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Detailed Results</CardTitle>
                <CardDescription>Individual trunk synchronization status</CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-64">
                  <div className="space-y-2">
                    {syncResults.results.map((result) => (
                      <div 
                        key={result.trunkId}
                        className="flex items-center justify-between p-3 rounded border"
                        data-testid={`sync-result-${result.trunkId}`}
                      >
                        <div className="flex items-center gap-3">
                          {result.success ? (
                            <CheckCircle className="h-4 w-4 text-green-500" />
                          ) : (
                            <XCircle className="h-4 w-4 text-red-500" />
                          )}
                          <div>
                            <div className="font-medium text-sm">{result.trunkName}</div>
                            {result.domainName && (
                              <div className="text-xs text-muted-foreground">{result.domainName}</div>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <Badge variant={result.success ? "default" : "destructive"}>
                            {result.success ? "Synced" : "Failed"}
                          </Badge>
                          {result.error && (
                            <div className="text-xs text-red-600 mt-1 max-w-48 truncate" title={result.error}>
                              {result.error}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3">
            {syncResults && (
              <Button 
                onClick={handleSync}
                variant="outline"
                disabled={bulkSyncMutation.isPending}
                data-testid="button-resync"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Re-sync
              </Button>
            )}
            <Button 
              onClick={handleClose}
              variant={syncResults ? "default" : "outline"}
              data-testid="button-close-sync"
            >
              {syncResults ? "Close" : "Cancel"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}