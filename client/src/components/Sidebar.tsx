import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";

const navigationItems = [
  { name: "Dashboard", href: "/", icon: "dashboard" },
  { name: "Resellers", href: "/resellers", icon: "business" },
  { name: "Domains", href: "/domains", icon: "domain" },
  { name: "WhatsApp Business", href: "/whatsapp", icon: "chat" },
  { name: "NetSapiens", href: "/netsapiens", icon: "phone" },
  { name: "Call Routes", href: "/routes", icon: "alt_route" },
  { name: "SIP Trunks", href: "/sip-trunks", icon: "settings_ethernet" },
  { name: "Janus Gateway", href: "/janus", icon: "hub" },
];

const managementItems = [
  { name: "Users", href: "/users", icon: "people" },
  { name: "Reports", href: "/reports", icon: "analytics" },
  { name: "Settings", href: "/settings", icon: "settings" },
];

export function Sidebar() {
  const [location] = useLocation();

  return (
    <aside className="w-64 bg-white shadow-lg" data-testid="sidebar">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
            <span className="material-icons text-white text-xl">router</span>
          </div>
          <div>
            <h1 className="text-lg font-medium text-gray-900">TeleRoute Pro</h1>
            <p className="text-sm text-gray-500">Call Routing Platform</p>
          </div>
        </div>
      </div>
      
      <nav className="mt-6">
        <div className="px-3">
          <div className="space-y-1">
            {navigationItems.map((item) => {
              const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
              
              return (
                <Link key={item.name} href={item.href}>
                  <a
                    className={cn(
                      "flex items-center px-3 py-2 text-sm font-medium rounded-lg",
                      isActive
                        ? "bg-blue-50 text-primary border-r-2 border-primary rounded-r-none"
                        : "text-gray-700 hover:bg-gray-50"
                    )}
                    data-testid={`nav-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <span className="material-icons mr-3 text-lg">{item.icon}</span>
                    {item.name}
                  </a>
                </Link>
              );
            })}
          </div>
        </div>
        
        <div className="px-3 mt-8">
          <h3 className="px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Management</h3>
          <div className="mt-2 space-y-1">
            {managementItems.map((item) => {
              const isActive = location === item.href;
              
              return (
                <Link key={item.name} href={item.href}>
                  <a
                    className={cn(
                      "flex items-center px-3 py-2 text-sm font-medium rounded-lg",
                      isActive
                        ? "bg-blue-50 text-primary"
                        : "text-gray-700 hover:bg-gray-50"
                    )}
                    data-testid={`nav-${item.name.toLowerCase()}`}
                  >
                    <span className="material-icons mr-3 text-lg">{item.icon}</span>
                    {item.name}
                  </a>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
    </aside>
  );
}
