import axios from 'axios';

const API_BASE_URL = (import.meta as any).env?.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 请求拦截器：添加认证token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// 响应拦截器：处理错误
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export interface Service {
  id: number;
  name: string;
  description?: string;
  url: string;
  icon_url?: string;
  category: string;
  is_active: boolean;
  health_check_url?: string;
  created_at: string;
  updated_at?: string;
}

export interface CreateServiceRequest {
  name: string;
  description?: string;
  url: string;
  icon_url?: string;
  category: string;
  is_active?: boolean;
  health_check_url?: string;
}

export interface UpdateServiceRequest extends Partial<CreateServiceRequest> {}

export const auth = {
  login: async (username: string, password: string) => {
    const response = await api.post('/auth/login', { username, password });
    return response.data;
  },
};

export const services = {
  getAll: async (params?: { q?: string; group?: string }) => {
    const response = await api.get('/services', { params });
    return response.data;
  },

  getById: async (id: number) => {
    const response = await api.get(`/services/${id}`);
    return response.data;
  },

  create: async (service: CreateServiceRequest) => {
    const response = await api.post('/services', service);
    return response.data;
  },

  update: async (id: number, service: UpdateServiceRequest) => {
    const response = await api.put(`/services/${id}`, service);
    return response.data;
  },

  delete: async (id: number) => {
    const response = await api.delete(`/services/${id}`);
    return response.data;
  },

  checkHealth: async (id: number) => {
    const response = await api.get(`/health/${id}`);
    return response.data;
  },

  uploadIcon: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('filename', file.name);

    const response = await api.post('/upload/icon', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
};

export default api;
