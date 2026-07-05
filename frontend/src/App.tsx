import React, { useState, useEffect } from 'react';
import { LoginForm } from './components/LoginForm';
import { ServiceCard } from './components/ServiceCard';
import { ServiceForm } from './components/ServiceForm';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Card, CardContent } from './components/ui/card';
import { services, Service, CreateServiceRequest, UpdateServiceRequest } from './lib/api';
import { Plus, Search, LogOut, Grid, List } from 'lucide-react';

const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(null);
  const [serviceList, setServiceList] = useState<Service[]>([]);
  const [filteredServices, setFilteredServices] = useState<Service[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingService, setEditingService] = useState<Service | undefined>();
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    if (storedToken) {
      setToken(storedToken);
      fetchServices();
    }
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredServices(serviceList);
    } else {
      const filtered = serviceList.filter(service =>
        service.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        service.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        service.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        service.url.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredServices(filtered);
    }
  }, [serviceList, searchQuery]);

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
    fetchServices();
  };

  const handleLogout = () => {
    setToken(null);
    localStorage.removeItem('token');
    setServiceList([]);
    setFilteredServices([]);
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

  const handleHealthCheck = async (id: number) => {
    const result = await services.checkHealth(id);
    if (!result.healthy) {
      alert(`服务健康检查失败: ${result.error || '未知错误'}`);
    }
  };

  const handleUploadIcon = async (file: File) => {
    const result = await services.uploadIcon(file);
    return result.icon_url;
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

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold">家服务汇总</h1>
            <div className="flex items-center space-x-4">
              <Button onClick={openCreateForm}>
                <Plus className="h-4 w-4 mr-2" />
                添加服务
              </Button>
              <Button variant="outline" onClick={handleLogout}>
                <LogOut className="h-4 w-4 mr-2" />
                登出
              </Button>
            </div>
          </div>

          <div className="flex items-center space-x-4 mt-4">
            <div className="flex-1 max-w-md">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="搜索服务..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant={viewMode === 'grid' ? 'default' : 'outline'}
                size="icon"
                onClick={() => setViewMode('grid')}
              >
                <Grid className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === 'list' ? 'default' : 'outline'}
                size="icon"
                onClick={() => setViewMode('list')}
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {loading ? (
          <div className="text-center py-8">
            <p className="text-muted-foreground">加载中...</p>
          </div>
        ) : filteredServices.length === 0 ? (
          <Card className="text-center py-8">
            <CardContent>
              <p className="text-muted-foreground">
                {searchQuery ? '没有找到匹配的服务' : '还没有添加任何服务'}
              </p>
              {!searchQuery && (
                <Button onClick={openCreateForm} className="mt-4">
                  <Plus className="h-4 w-4 mr-2" />
                  添加第一个服务
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className={
            viewMode === 'grid'
              ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
              : "space-y-4"
          }>
            {filteredServices.map((service) => (
              <ServiceCard
                key={service.id}
                service={service}
                onEdit={openEditForm}
                onDelete={handleDeleteService}
                onHealthCheck={handleHealthCheck}
              />
            ))}
          </div>
        )}
      </main>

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
