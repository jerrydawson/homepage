import React, { useState } from 'react';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Service } from '@/lib/api';
import { getFaviconUrl, resolveServiceUrl } from '@/lib/utils';
import { ExternalLink, Shield, ShieldX, Edit, Trash2 } from 'lucide-react';

interface ServiceCardProps {
  service: Service;
  onEdit: (service: Service) => void;
  onDelete: (id: number) => void;
  onHealthCheck: (id: number) => Promise<void>;
}

export const ServiceCard: React.FC<ServiceCardProps> = ({
  service,
  onEdit,
  onDelete,
  onHealthCheck,
}) => {
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);
  const [healthStatus, setHealthStatus] = useState<boolean | null>(null);

  const handleHealthCheck = async () => {
    setIsCheckingHealth(true);
    try {
      await onHealthCheck(service.id);
      // 这里可以根据实际的健康检查结果设置状态
      setHealthStatus(true);
    } catch (error) {
      setHealthStatus(false);
    } finally {
      setIsCheckingHealth(false);
    }
  };

  const handleCardClick = () => {
    window.open(resolveServiceUrl(service.url), '_blank');
  };

  return (
    <Card className="hover:shadow-lg transition-shadow cursor-pointer group">
      <CardHeader className="pb-3" onClick={handleCardClick}>
        <div className="flex items-center space-x-3">
          <img
            src={service.icon_url || getFaviconUrl(service.url)}
            alt={`${service.name} icon`}
            className="w-10 h-10 rounded-lg object-contain bg-gray-100 dark:bg-gray-800"
            onError={(e) => {
              const target = e.target as HTMLImageElement;
              target.src = '/favicon.ico';
            }}
          />
          <div className="flex-1 min-w-0">
            <CardTitle className="text-lg truncate">{service.name}</CardTitle>
            <p className="text-sm text-muted-foreground truncate">{service.category}</p>
          </div>
          <div className="flex items-center space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(service);
              }}
            >
              <Edit className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(service.id);
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent onClick={handleCardClick}>
        {service.description && (
          <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
            {service.description}
          </p>
        )}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ExternalLink className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground truncate">
              {(() => { try { return new URL(resolveServiceUrl(service.url)).host; } catch { return service.url; } })()}
            </span>
          </div>
          {service.health_check_url && (
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                handleHealthCheck();
              }}
              disabled={isCheckingHealth}
              className="text-xs"
            >
              {isCheckingHealth ? (
                '检查中...'
              ) : healthStatus === null ? (
                '健康检查'
              ) : healthStatus ? (
                <Shield className="h-4 w-4 text-green-500" />
              ) : (
                <ShieldX className="h-4 w-4 text-red-500" />
              )}
            </Button>
          )}
        </div>
      </CardContent>

      <CardFooter className="pt-0">
        <Button
          variant="outline"
          className="w-full"
          onClick={handleCardClick}
        >
          <ExternalLink className="h-4 w-4 mr-2" />
          访问服务
        </Button>
      </CardFooter>
    </Card>
  );
};
