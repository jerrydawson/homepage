import React, { useState, useEffect, useMemo, useRef } from 'react';
import { LoginForm } from './components/LoginForm';
import { ServiceCard } from './components/ServiceCard';
import { ServiceForm } from './components/ServiceForm';
import { CyclePanel } from './components/CyclePanel';
import { Button } from './components/ui/button';
import { auth, services, touchIdErrorMessage, Service, CreateServiceRequest, UpdateServiceRequest } from './lib/api';
import { cn } from './lib/utils';
import { Plus, Search, LogOut, LayoutGrid, List, RefreshCw, Fingerprint, Home, X, Loader2 } from 'lucide-react';
import { browserSupportsWebAuthn } from '@simplewebauthn/browser';

const greeting = () => {
  const h = new Date().getHours();
  if (h < 6) return '夜深了';
  if (h < 12) return '早上好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
};

const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(null);
  const [serviceList, setServiceList] = useState<Service[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingService, setEditingService] = useState<Service | undefined>();
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(
    () => (localStorage.getItem('viewMode') as 'grid' | 'list') || 'grid'
  );
  const [view, setView] = useState<'services' | 'cycle'>('services');
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [showTouchIdPrompt, setShowTouchIdPrompt] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const supportsTouchId = browserSupportsWebAuthn();

  // 同步门户登录 Cookie；若是从子应用（如 /childcare/）跳来登录的，完成后跳回去
  const enterPortal = async () => {
    await auth.syncSession();
    const next = new URLSearchParams(window.location.search).get('next');
    if (next && next.startsWith('/') && !next.startsWith('//')) {
      window.location.replace(next);
      return;
    }
    fetchServices();
  };

  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    if (storedToken) {
      setToken(storedToken);
      enterPortal();
    }
  }, []);

  useEffect(() => {
    setShowTouchIdPrompt(
      !!token && supportsTouchId && !auth.touchIdBound() && !localStorage.getItem('touchid-prompt-dismissed')
    );
  }, [token]);

  useEffect(() => { localStorage.setItem('viewMode', viewMode); }, [viewMode]);

  // 按 / 聚焦搜索框
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  const categories = useMemo(
    () => [...new Set(serviceList.map(s => s.category || '其他'))],
    [serviceList]
  );

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return serviceList.filter(service =>
      (!category || (service.category || '其他') === category) &&
      (!q ||
        service.name.toLowerCase().includes(q) ||
        service.description?.toLowerCase().includes(q) ||
        service.category.toLowerCase().includes(q) ||
        service.url.toLowerCase().includes(q))
    );
  }, [serviceList, searchQuery, category]);

  const groups = useMemo(() => {
    const map = new Map<string, Service[]>();
    filteredServices.forEach(s => {
      const c = s.category || '其他';
      map.set(c, [...(map.get(c) || []), s]);
    });
    // “其他”放最后
    return [...map.entries()].sort(([a], [b]) => (a === '其他' ? 1 : 0) - (b === '其他' ? 1 : 0));
  }, [filteredServices]);

  const fetchServices = async () => {
    setLoading(true);
    try {
      const data = await services.getAll();
      setServiceList(data);
    } catch (error: any) {
      console.error('Failed to fetch services:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (newToken: string) => {
    setToken(newToken);
    localStorage.setItem('token', newToken);
    enterPortal();
  };

  const handleLogout = async () => {
    await auth.logout().catch(() => {});
    setToken(null);
    localStorage.removeItem('token');
    setServiceList([]);
  };

  const handleCreateService = async (data: CreateServiceRequest | UpdateServiceRequest) => {
    await services.create(data as CreateServiceRequest);
    fetchServices();
  };

  const handleUpdateService = async (data: CreateServiceRequest | UpdateServiceRequest) => {
    if (editingService) {
      await services.update(editingService.id, data);
      fetchServices();
    }
  };

  const handleDeleteService = async (id: number) => {
    if (confirm('确定要删除这个服务吗？')) {
      await services.delete(id);
      fetchServices();
    }
  };

  const handleUploadIcon = async (file: File) => {
    const result = await services.uploadIcon(file);
    return result.icon_url;
  };

  const [registering, setRegistering] = useState(false);
  const handleRegisterTouchId = async () => {
    setRegistering(true);
    try {
      await auth.registerTouchId();
      setShowTouchIdPrompt(false);
      setNotice({ text: 'Touch ID 绑定成功，下次可直接用 Touch ID 登录', ok: true });
    } catch (error) {
      console.error('Failed to register Touch ID:', error);
      setNotice({ text: touchIdErrorMessage(error, 'Touch ID 绑定失败'), ok: false });
    } finally {
      setRegistering(false);
    }
  };

  const dismissTouchIdPrompt = () => {
    localStorage.setItem('touchid-prompt-dismissed', '1');
    setShowTouchIdPrompt(false);
  };

  const openCreateForm = () => {
    setEditingService(undefined);
    setShowForm(true);
  };

  const openEditForm = (service: Service) => {
    setEditingService(service);
    setShowForm(true);
  };

  if (!token) {
    return <LoginForm onLogin={handleLogin} />;
  }

  if (view === 'cycle') {
    return <CyclePanel onBack={() => setView('services')} />;
  }

  const gridClass = viewMode === 'grid'
    ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4'
    : 'space-y-2';

  return (
    <div className="app-bg min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b bg-background/70 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-sky-500 flex items-center justify-center shadow-md shadow-indigo-500/30">
            <Home className="h-5 w-5 text-white" />
          </div>
          <h1 className="text-lg font-semibold tracking-tight">家服务汇总</h1>
          <div className="ml-auto flex items-center gap-1.5">
            <Button variant="ghost" size="sm" onClick={() => setView('cycle')} title="节点循环">
              <RefreshCw className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">节点循环</span>
            </Button>
            {supportsTouchId && (
              <Button variant="ghost" size="sm" onClick={handleRegisterTouchId} disabled={registering} title="在本设备绑定 Touch ID">
                <Fingerprint className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">绑定 Touch ID</span>
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={handleLogout} title="登出">
              <LogOut className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">登出</span>
            </Button>
            <Button size="sm" onClick={openCreateForm} className="ml-1 rounded-lg">
              <Plus className="h-4 w-4 sm:mr-1.5" />
              <span className="hidden sm:inline">添加服务</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
        {/* Hero */}
        <div className="flex flex-col md:flex-row md:items-end gap-4 md:justify-between mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">{greeting()}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              共 {serviceList.length} 个服务 · {new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                ref={searchRef}
                placeholder="搜索服务…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 w-full rounded-xl border bg-card/80 pl-9 pr-9 text-sm outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
              />
              <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground border rounded px-1.5 py-0.5">/</kbd>
            </div>
            <div className="flex rounded-xl border bg-card/80 p-0.5">
              {(['grid', 'list'] as const).map(m => (
                <button
                  key={m}
                  onClick={() => setViewMode(m)}
                  title={m === 'grid' ? '网格' : '列表'}
                  className={cn(
                    'h-9 w-9 rounded-lg flex items-center justify-center text-muted-foreground transition',
                    viewMode === m && 'bg-primary text-primary-foreground shadow-sm'
                  )}
                >
                  {m === 'grid' ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Touch ID prompt */}
        {showTouchIdPrompt && (
          <div className="mb-6 flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3">
            <Fingerprint className="h-5 w-5 text-primary shrink-0" />
            <p className="text-sm flex-1">在本设备绑定 Touch ID，下次登录无需输入密码。</p>
            <Button size="sm" onClick={handleRegisterTouchId} disabled={registering} className="rounded-lg">
              {registering && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}立即绑定
            </Button>
            <button onClick={dismissTouchIdPrompt} title="不再提示" className="p-1 text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Category chips */}
        {categories.length > 1 && (
          <div className="mb-6 flex flex-wrap gap-2">
            {[null, ...categories].map(c => (
              <button
                key={c ?? '__all'}
                onClick={() => setCategory(c)}
                className={cn(
                  'h-8 rounded-full border px-3.5 text-sm transition',
                  category === c
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-card/70 text-muted-foreground hover:text-foreground hover:border-foreground/30'
                )}
              >
                {c ?? '全部'}
                <span className="ml-1.5 text-xs opacity-60">
                  {c ? serviceList.filter(s => (s.category || '其他') === c).length : serviceList.length}
                </span>
              </button>
            ))}
          </div>
        )}

        {loading && serviceList.length === 0 ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="h-5 w-5 mr-2 animate-spin" /> 加载中…
          </div>
        ) : filteredServices.length === 0 ? (
          <div className="rounded-2xl border border-dashed bg-card/50 py-16 text-center">
            <p className="text-muted-foreground">
              {searchQuery || category ? '没有找到匹配的服务' : '还没有添加任何服务'}
            </p>
            {!searchQuery && !category && (
              <Button onClick={openCreateForm} className="mt-4 rounded-lg">
                <Plus className="h-4 w-4 mr-2" />
                添加第一个服务
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {groups.map(([name, items]) => (
              <section key={name}>
                {groups.length > 1 && (
                  <h3 className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {name}
                    <span className="h-px flex-1 bg-border" />
                  </h3>
                )}
                <div className={gridClass}>
                  {items.map((service) => (
                    <ServiceCard
                      key={service.id}
                      service={service}
                      layout={viewMode}
                      onEdit={openEditForm}
                      onDelete={handleDeleteService}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {/* Toast */}
      {notice && (
        <div className={cn(
          'fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl px-4 py-2.5 text-sm shadow-lg',
          notice.ok ? 'bg-foreground text-background' : 'bg-rose-600 text-white'
        )}>
          {notice.text}
        </div>
      )}

      {/* Service Form Dialog */}
      <ServiceForm
        service={editingService}
        open={showForm}
        onClose={() => setShowForm(false)}
        onSubmit={editingService ? handleUpdateService : handleCreateService}
        onUploadIcon={handleUploadIcon}
      />
    </div>
  );
};

export default App;
