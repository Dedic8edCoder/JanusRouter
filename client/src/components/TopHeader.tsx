import { useAuth } from "@/hooks/useAuth";

interface Breadcrumb {
  label: string;
  href?: string;
}

interface TopHeaderProps {
  title: string;
  breadcrumbs?: Breadcrumb[];
}

export function TopHeader({ title, breadcrumbs = [] }: TopHeaderProps) {
  const { user } = useAuth();

  return (
    <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4" data-testid="header-top">
      <div className="flex items-center justify-between">
        <div>
          {breadcrumbs.length > 0 && (
            <nav className="flex" aria-label="Breadcrumb">
              <ol className="flex items-center space-x-2">
                {breadcrumbs.map((breadcrumb, index) => (
                <li key={index} className="flex items-center">
                  {index > 0 && <span className="text-gray-400 text-sm mx-2">/</span>}
                  {breadcrumb.href ? (
                    <a href={breadcrumb.href} className="text-gray-500 hover:text-gray-700 text-sm">
                      {breadcrumb.label}
                    </a>
                  ) : (
                    <span className="text-gray-900 text-sm font-medium">{breadcrumb.label}</span>
                  )}
                </li>
                ))}
              </ol>
            </nav>
          )}
          <h1 className="text-2xl font-semibold text-gray-900 mt-1">{title}</h1>
        </div>
        
        <div className="flex items-center space-x-4">
          {/* Notification Bell */}
          <button className="relative p-2 text-gray-400 hover:text-gray-500" data-testid="button-notifications">
            <span className="material-icons">notifications</span>
            <span className="absolute top-1 right-1 w-2 h-2 bg-error rounded-full"></span>
          </button>
          
          {/* User Profile */}
          <div className="flex items-center space-x-3" data-testid="user-profile">
            <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
              <span className="text-white text-sm font-medium">
                {(user as any)?.firstName ? (user as any).firstName.charAt(0).toUpperCase() : 'U'}
                {(user as any)?.lastName ? (user as any).lastName.charAt(0).toUpperCase() : 'U'}
              </span>
            </div>
            <div className="hidden md:block">
              <p className="text-sm font-medium text-gray-900" data-testid="text-user-name">
                {(user as any)?.firstName && (user as any)?.lastName 
                  ? `${(user as any).firstName} ${(user as any).lastName}` 
                  : (user as any)?.email || 'User'}
              </p>
              <p className="text-xs text-gray-500" data-testid="text-user-role">System Administrator</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
