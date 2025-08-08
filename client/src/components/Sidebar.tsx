import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";

const navigationItems = [
  { name: "Dashboard", href: "/", icon: "dashboard" },
  { name: "Resellers", href: "/resellers", icon: "business" },
  { name: "Domains", href: "/domains", icon: "domain" },
  { name: "WhatsApp Business", href: "/whatsapp", icon: "business" },
  { name: "Phone Numbers", href: "/whatsapp-numbers", icon: "phone", isSubItem: true },
  { name: "NetSapiens", href: "/netsapiens", icon: "phone" },
  { name: "SIP Trunks", href: "/sip-trunks", icon: "settings_ethernet", isSubItem: true },
  { name: "Call Routes", href: "/routes", icon: "alt_route" },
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
    <aside className="w-64 bg-slate-900 text-white shadow-xl" data-testid="sidebar">
      {/* Header Section */}
      <div className="p-6 border-b border-slate-700">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg">
            <span className="material-icons text-white text-xl">router</span>
          </div>
          <div>
            <h1 className="text-lg font-semibold text-white">TeleRoute Pro</h1>
            <p className="text-sm text-slate-400">Call Routing Platform</p>
          </div>
        </div>
      </div>
      
      {/* Navigation Section */}
      <nav className="flex-1 py-6">
        <div className="px-4">
          <div className="space-y-2">
            {navigationItems.map((item) => {
              const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
              
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "group flex items-center text-sm font-medium rounded-xl transition-all duration-200",
                    item.isSubItem ? "px-8 py-2 ml-4" : "px-4 py-3",
                    isActive
                      ? "bg-blue-600 text-white shadow-lg"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  )}
                  data-testid={`nav-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <span className={cn(
                    "material-icons mr-3 transition-colors",
                    item.isSubItem ? "text-base" : "text-lg",
                    isActive ? "text-white" : "text-slate-400 group-hover:text-white"
                  )}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.name}</span>
                </Link>
              );
            })}
          </div>
        </div>
        
        {/* Management Section */}
        <div className="px-4 mt-8">
          <h3 className="px-4 mb-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Management
          </h3>
          <div className="space-y-2">
            {managementItems.map((item) => {
              const isActive = location === item.href;
              
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "group flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200",
                    isActive
                      ? "bg-blue-600 text-white shadow-lg"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  )}
                  data-testid={`nav-${item.name.toLowerCase()}`}
                >
                  <span className={cn(
                    "material-icons mr-3 text-lg transition-colors",
                    isActive ? "text-white" : "text-slate-400 group-hover:text-white"
                  )}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.name}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
    </aside>
  );
}
