import React, { useEffect, useState } from 'react';
import { Service, services } from '@/lib/api';
import { cn, resolveServiceUrl } from '@/lib/utils';
import { ArrowUpRight, Pencil, Trash2 } from 'lucide-react';

interface ServiceCardProps {
  service: Service;
  layout: 'grid' | 'list';
  onEdit: (service: Service) => void;
  onDelete: (id: number) => void;
}

type Health = 'none' | 'checking' | 'up' | 'down';

// 由名称生成稳定的色相，用作无图标时的字母头像底色
const hueOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

const ServiceIcon: React.FC<{ service: Service; href: string }> = ({ service, href }) => {
  const candidates = [service.icon_url, (() => { try { return new URL('/favicon.ico', href).toString(); } catch { return ''; } })()]
    .filter(Boolean) as string[];
  const [idx, setIdx] = useState(0);
  const hue = hueOf(service.name);

  if (idx >= candidates.length) {
    return (
      <div
        className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-white text-lg font-semibold shadow-sm"
        style={{ background: `linear-gradient(135deg, hsl(${hue} 70% 55%), hsl(${(hue + 40) % 360} 70% 45%))` }}
      >
        {service.name.trim().charAt(0).toUpperCase()}
      </div>
    );
  }
  return (
    <div className="w-11 h-11 shrink-0 rounded-xl bg-white dark:bg-slate-800 ring-1 ring-black/5 dark:ring-white/10 flex items-center justify-center shadow-sm">
      <img src={candidates[idx]} alt="" className="w-7 h-7 object-contain" onError={() => setIdx(idx + 1)} />
    </div>
  );
};

const HealthDot: React.FC<{ health: Health; onClick: (e: React.MouseEvent) => void }> = ({ health, onClick }) => {
  if (health === 'none') return null;
  const label = { checking: '检查中', up: '在线', down: '离线' }[health];
  return (
    <button
      onClick={onClick}
      title={`${label}（点击重新检查）`}
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs text-muted-foreground hover:bg-accent"
    >
      <span className="relative flex h-2 w-2">
        {health === 'up' && <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 animate-ping" />}
        <span className={cn(
          'relative inline-flex h-2 w-2 rounded-full',
          health === 'up' && 'bg-emerald-500',
          health === 'down' && 'bg-rose-500',
          health === 'checking' && 'bg-slate-400 animate-pulse',
        )} />
      </span>
      {label}
    </button>
  );
};

export const ServiceCard: React.FC<ServiceCardProps> = ({ service, layout, onEdit, onDelete }) => {
  const [health, setHealth] = useState<Health>(service.health_check_url ? 'checking' : 'none');
  const href = resolveServiceUrl(service.url);
  const host = (() => { try { return new URL(href).host; } catch { return service.url; } })();

  const checkHealth = async () => {
    if (!service.health_check_url) return;
    setHealth('checking');
    try {
      const result = await services.checkHealth(service.id);
      setHealth(result.healthy ? 'up' : 'down');
    } catch {
      setHealth('down');
    }
  };

  useEffect(() => { checkHealth(); }, [service.id, service.health_check_url]);

  const stop = (fn: () => void) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  const actions = (
    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
      <button onClick={stop(() => onEdit(service))} title="编辑" className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent">
        <Pencil className="h-3.5 w-3.5" />
      </button>
      <button onClick={stop(() => onDelete(service.id))} title="删除" className="p-1.5 rounded-md text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40">
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );

  if (layout === 'list') {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="group flex items-center gap-4 rounded-xl border bg-card/80 backdrop-blur px-4 py-3 transition hover:border-primary/40 hover:shadow-md"
      >
        <ServiceIcon service={service} href={href} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-medium truncate">{service.name}</span>
            <HealthDot health={health} onClick={stop(checkHealth)} />
          </div>
          <p className="text-sm text-muted-foreground truncate">{service.description || host}</p>
        </div>
        <span className="hidden md:block text-xs text-muted-foreground truncate max-w-[16rem]">{host}</span>
        {actions}
        <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
      </a>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="group relative flex flex-col rounded-2xl border bg-card/80 backdrop-blur p-5 transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5"
    >
      <div className="flex items-start gap-3">
        <ServiceIcon service={service} href={href} />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-tight truncate">{service.name}</h3>
          <p className="mt-1 text-xs text-muted-foreground truncate">{host}</p>
        </div>
        {actions}
      </div>
      {service.description && (
        <p className="mt-3 text-sm text-muted-foreground line-clamp-2">{service.description}</p>
      )}
      <div className="mt-auto pt-4 flex items-center justify-between">
        <HealthDot health={health} onClick={stop(checkHealth)} />
        <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-muted-foreground group-hover:text-primary transition-colors">
          打开 <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </div>
    </a>
  );
};
