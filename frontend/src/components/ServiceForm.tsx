import React, { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Service, CreateServiceRequest, UpdateServiceRequest } from '@/lib/api';
import { Upload, X, Image } from 'lucide-react';
import IconPicker from './IconPicker';

interface ServiceFormProps {
  service?: Service;
  open: boolean;
  onClose: () => void;
  onSubmit: (data: CreateServiceRequest | UpdateServiceRequest) => Promise<void>;
  onUploadIcon: (file: File) => Promise<string>;
}

export const ServiceForm: React.FC<ServiceFormProps> = ({
  service,
  open,
  onClose,
  onSubmit,
  onUploadIcon,
}) => {
  const [formData, setFormData] = useState<CreateServiceRequest>({
    name: service?.name || '',
    description: service?.description || '',
    url: service?.url || '',
    icon_url: service?.icon_url || '',
    category: service?.category || '其他',
    is_active: service?.is_active ?? true,
    health_check_url: service?.health_check_url || '',
  });

  const [uploadingIcon, setUploadingIcon] = useState(false);
  const [iconPreview, setIconPreview] = useState<string>(service?.icon_url || '');
  const [showIconPicker, setShowIconPicker] = useState(false);

  // 当service属性改变时，更新表单数据
  useEffect(() => {
    if (service) {
      console.log('ServiceForm: 更新服务数据', service);
      setFormData({
        name: service.name,
        description: service.description || '',
        url: service.url,
        icon_url: service.icon_url || '',
        category: service.category,
        is_active: service.is_active,
        health_check_url: service.health_check_url || '',
      });
      setIconPreview(service.icon_url || '');
    }
  }, [service]);

  // 当对话框打开时，初始化表单数据
  useEffect(() => {
    if (open) {
      console.log('ServiceForm: 对话框打开', { service, open });
      if (service) {
        // 编辑模式：加载服务数据
        console.log('ServiceForm: 进入编辑模式');
        setFormData({
          name: service.name,
          description: service.description || '',
          url: service.url,
          icon_url: service.icon_url || '',
          category: service.category,
          is_active: service.is_active,
          health_check_url: service.health_check_url || '',
        });
        setIconPreview(service.icon_url || '');
      } else {
        // 添加模式：重置表单
        console.log('ServiceForm: 进入添加模式');
        setFormData({
          name: '',
          description: '',
          url: '',
          icon_url: '',
          category: '其他',
          is_active: true,
          health_check_url: '',
        });
        setIconPreview('');
      }
    }
  }, [open, service]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onSubmit(formData);
      onClose();
      resetForm();
    } catch (error) {
      console.error('Failed to save service:', error);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      url: '',
      icon_url: '',
      category: '其他',
      is_active: true,
      health_check_url: '',
    });
    setIconPreview('');
  };

  const handleIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingIcon(true);
    try {
      const iconUrl = await onUploadIcon(file);
      setFormData(prev => ({ ...prev, icon_url: iconUrl }));
      setIconPreview(iconUrl);
    } catch (error) {
      console.error('Failed to upload icon:', error);
    } finally {
      setUploadingIcon(false);
    }
  };

  const removeIcon = () => {
    setFormData(prev => ({ ...prev, icon_url: '' }));
    setIconPreview('');
  };

  const handlePickIcon = (url: string) => {
    setFormData(prev => ({ ...prev, icon_url: url }));
    setIconPreview(url);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{service ? '编辑服务' : '添加服务'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="name" className="text-sm font-medium">
              服务名称 *
            </label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              required
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="description" className="text-sm font-medium">
              描述
            </label>
            <Input
              id="description"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="url" className="text-sm font-medium">
              服务地址 *
            </label>
            <Input
              id="url"
              type="url"
              value={formData.url}
              onChange={(e) => setFormData(prev => ({ ...prev, url: e.target.value }))}
              required
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="category" className="text-sm font-medium">
              分类
            </label>
            <Input
              id="category"
              value={formData.category}
              onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="health_check_url" className="text-sm font-medium">
              健康检查地址
            </label>
            <Input
              id="health_check_url"
              type="url"
              value={formData.health_check_url}
              onChange={(e) => setFormData(prev => ({ ...prev, health_check_url: e.target.value }))}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">图标</label>
            <div className="flex items-center space-x-4">
              {(iconPreview || formData.icon_url) && (
                <div className="relative">
                  <img
                    src={iconPreview || formData.icon_url}
                    alt="Service icon"
                    className="w-16 h-16 rounded-lg object-contain bg-gray-100 dark:bg-gray-800"
                  />
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon"
                    className="absolute -top-2 -right-2 h-6 w-6"
                    onClick={removeIcon}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Input
                  type="file"
                  accept="image/*"
                  onChange={handleIconUpload}
                  disabled={uploadingIcon}
                  className="hidden"
                  id="icon-upload"
                />
                <label htmlFor="icon-upload">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={uploadingIcon}
                    asChild
                  >
                    <span className="cursor-pointer">
                      <Upload className="h-4 w-4 mr-2" />
                      {uploadingIcon ? '上传中...' : '上传图标'}
                    </span>
                  </Button>
                </label>
                <Button type="button" variant="outline" onClick={() => setShowIconPicker(true)}>
                  <Image className="h-4 w-4 mr-2" /> 从库选择
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              取消
            </Button>
            <Button type="submit">
              {service ? '更新' : '添加'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>

      <IconPicker
        open={showIconPicker}
        onClose={() => setShowIconPicker(false)}
        onSelect={handlePickIcon}
      />
    </Dialog>
  );
};
