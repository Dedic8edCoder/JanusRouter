import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import Dashboard from "@/pages/dashboard";
import Landing from "@/pages/landing";
import Resellers from "@/pages/resellers";
import Domains from "@/pages/domains";
import WhatsApp from "@/pages/whatsapp";
import WhatsAppNumbers from "@/pages/whatsapp-numbers";
import NetSapiens from "@/pages/netsapiens";
import SipTrunks from "@/pages/sip-trunks";
import Routes from "@/pages/routes";
import JanusGateway from "@/pages/janus";
import NotFound from "@/pages/not-found";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <Switch>
      {isLoading || !isAuthenticated ? (
        <Route path="/" component={Landing} />
      ) : (
        <>
          <Route path="/" component={Dashboard} />
          <Route path="/resellers" component={Resellers} />
          <Route path="/domains" component={Domains} />
          <Route path="/whatsapp" component={WhatsApp} />
          <Route path="/whatsapp-numbers" component={WhatsAppNumbers} />
          <Route path="/netsapiens" component={NetSapiens} />
          <Route path="/sip-trunks" component={SipTrunks} />
          <Route path="/routes" component={Routes} />
          <Route path="/janus" component={JanusGateway} />
        </>
      )}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
