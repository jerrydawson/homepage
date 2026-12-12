import axios from 'axios';
import { startRegistration, startAuthentication } from '@simplewebauthn/browser';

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
      window.location.href = '/login' + window.location.search;  // 保留 ?next=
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

  // Touch ID（WebAuthn）：登录后在本设备绑定
  registerTouchId: async () => {
    const { options, state } = (await api.post('/auth/webauthn/register/options')).data;
    const credential = await startRegistration({ optionsJSON: JSON.parse(options) });
    await api.post('/auth/webauthn/register/verify', { credential, state });
    localStorage.setItem(TOUCH_ID_FLAG, '1');
  },

  loginWithTouchId: async () => {
    const { options, state } = (await api.post('/auth/webauthn/login/options')).data;
    const credential = await startAuthentication({ optionsJSON: JSON.parse(options) });
    const response = await api.post('/auth/webauthn/login/verify', { credential, state });
    localStorage.setItem(TOUCH_ID_FLAG, '1');
    return response.data;
  },

  // 门户统一登录：把 token 同步为同域 Cookie，供 /childcare/ 等子应用校验
  syncSession: async () => {
    await api.post('/auth/session');
  },

  logout: async () => {
    await api.post('/auth/logout');
  },

  // 本浏览器是否已绑定/用过 Touch ID（仅用于界面提示）
  touchIdBound: () => localStorage.getItem(TOUCH_ID_FLAG) === '1',
};

const TOUCH_ID_FLAG = 'touchid-bound';

// 将 WebAuthn / 接口错误转换为可读提示
export function touchIdErrorMessage(error: any, fallback: string): string {
  if (error?.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED' || error?.name === 'InvalidStateError') {
    return '本设备已绑定过 Touch ID';
  }
  if (error?.name === 'NotAllowedError') return '已取消、超时或本设备无可用通行密钥，请重试';
  if (error?.name === 'SecurityError') {
    return '当前域名或 HTTPS 证书不受信任，请通过 https://home.jerrysoft.com 访问';
  }
  if (error?.name === 'NotSupportedError') return '当前浏览器或设备不支持 Touch ID 通行密钥';

  // 请求未到达服务端（断网、DNS/代理异常、TLS 握手失败、旧缓存连接等）
  if (axios.isAxiosError(error) && !error.response) {
    return '无法连接服务器，请检查网络/代理或清除浏览器缓存后重试';
  }

  const detail = error?.response?.data?.detail;
  if (detail === 'Unknown credential') {
    return '服务器未找到该通行密钥，请先用密码登录后重新绑定';
  }
  if (detail === 'Challenge expired') return '验证已过期，请重试';
  if (typeof detail === 'string' && detail) return `${fallback}：${detail}`;
  if (error?.response?.status) return `${fallback}（HTTP ${error.response.status}）`;

  const reason = error?.name || error?.message;
  return reason ? `${fallback}（${reason}）` : fallback;
}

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

// ---- Cycle runner (host service behind Caddy at /cycle/api) -----------------
const cycleApi = axios.create({
  baseURL: '/cycle/api',
  headers: { 'Content-Type': 'application/json' },
});
cycleApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
// Session expired (homePage tokens last 30 min): clear it and bounce to login,
// same as the main api — otherwise the Cycle page just shows a raw "invalid token".
cycleApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export interface CycleInstance {
  name: string;
  ip: string | null;
  state: string | null;
  proto: string | null;
  created: number | null;
}
export interface CycleStatus {
  protos: string[];
  modes: string[];
  cron: { when: string; cmd: string }[];
  region: string;
  lock_held: boolean;
  active: string | null;
  instances: CycleInstance[];
}
export interface CycleRun {
  id: string;
  proto: string;
  mode: string;
  status: 'running' | 'success' | 'failed';
  exit_code: number | null;
  started_at: string;
  ended_at: string | null;
  log?: string;
}
export interface CycleLogFile {
  name: string;
  size: number;
  mtime: number;
}

export const cycle = {
  status: async (): Promise<CycleStatus> => (await cycleApi.get('/status')).data,
  run: async (proto: string, mode: string): Promise<CycleRun> =>
    (await cycleApi.post('/run', { proto, mode })).data,
  runs: async (): Promise<CycleRun[]> => (await cycleApi.get('/runs')).data,
  runDetail: async (id: string): Promise<CycleRun> =>
    (await cycleApi.get(`/runs/${id}`)).data,
  logs: async (): Promise<CycleLogFile[]> => (await cycleApi.get('/logs')).data,
  logContent: async (name: string): Promise<{ name: string; content: string }> =>
    (await cycleApi.get(`/logs/${name}`)).data,

  // Live-follow a run's combined output. Uses fetch (not EventSource) so the
  // Bearer header can be sent. Calls onLine per chunk, onEnd with final meta.
  stream: (
    id: string,
    onLine: (text: string) => void,
    onEnd: (meta: CycleRun | null) => void,
    signal: AbortSignal
  ) => {
    const token = localStorage.getItem('token');
    fetch(`/cycle/api/runs/${id}/stream`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal,
    })
      .then(async (res) => {
        if (!res.body) { onEnd(null); return; }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = '';
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const frames = buf.split('\n\n');
          buf = frames.pop() || '';
          for (const frame of frames) {
            const isEnd = frame.includes('event: end');
            const dataLine = frame.split('\n').find((l) => l.startsWith('data: '));
            if (!dataLine) continue;
            const payload = dataLine.slice(6);
            if (isEnd) {
              try { onEnd(JSON.parse(payload)); } catch { onEnd(null); }
              return;
            }
            try { onLine(JSON.parse(payload).line); } catch { /* ignore */ }
          }
        }
        onEnd(null);
      })
      .catch(() => { /* aborted or network error */ });
  },
};

export default api;
