interface StatusCardProps {
  title: string;
  value: number | string;
  icon: string;
  trend?: string;
  trendType?: "positive" | "negative" | "warning" | "neutral";
}

export function StatusCard({ title, value, icon, trend, trendType = "neutral" }: StatusCardProps) {
  const getTrendColor = () => {
    switch (trendType) {
      case "positive":
        return "text-secondary";
      case "negative":
        return "text-error";
      case "warning":
        return "text-warning";
      default:
        return "text-gray-600";
    }
  };

  const getTrendIcon = () => {
    switch (trendType) {
      case "positive":
        return "trending_up";
      case "negative":
        return "trending_down";
      case "warning":
        return "warning";
      default:
        return "check_circle";
    }
  };

  const getIconBackgroundColor = () => {
    switch (icon) {
      case "domain":
        return "bg-secondary/10";
      case "chat":
        return "bg-green-100";
      case "settings_ethernet":
        return "bg-orange-100";
      case "alt_route":
        return "bg-blue-100";
      default:
        return "bg-gray-100";
    }
  };

  const getIconColor = () => {
    switch (icon) {
      case "domain":
        return "text-secondary";
      case "chat":
        return "text-green-600";
      case "settings_ethernet":
        return "text-warning";
      case "alt_route":
        return "text-primary";
      default:
        return "text-gray-600";
    }
  };

  return (
    <div className="bg-white rounded-lg shadow p-6" data-testid={`status-card-${title.toLowerCase().replace(/\s+/g, '-')}`}>
      <div className="flex items-center">
        <div className={`w-12 h-12 ${getIconBackgroundColor()} rounded-lg flex items-center justify-center`}>
          <span className={`material-icons ${getIconColor()}`}>{icon}</span>
        </div>
        <div className="ml-4">
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-semibold text-gray-900" data-testid={`value-${title.toLowerCase().replace(/\s+/g, '-')}`}>
            {value}
          </p>
        </div>
      </div>
      {trend && (
        <div className="mt-4">
          <div className={`flex items-center text-sm ${getTrendColor()}`}>
            <span className="material-icons mr-1 text-base">{getTrendIcon()}</span>
            <span data-testid={`trend-${title.toLowerCase().replace(/\s+/g, '-')}`}>{trend}</span>
          </div>
        </div>
      )}
    </div>
  );
}
