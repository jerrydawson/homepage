import React, { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { auth, touchIdErrorMessage } from '@/lib/api';
import { Fingerprint, Home, KeyRound, Loader2 } from 'lucide-react';
import { browserSupportsWebAuthn } from '@simplewebauthn/browser';

interface LoginFormProps {
  onLogin: (token: string) => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({ onLogin }) => {
  const supportsTouchId = browserSupportsWebAuthn();
  const [credentials, setCredentials] = useState({
    username: '',
    password: '',
  });
  const [loading, setLoading] = useState<'password' | 'touchid' | null>(null);
  const [error, setError] = useState('');
  // 支持 Touch ID 时默认收起密码表单
  const [showPassword, setShowPassword] = useState(!supportsTouchId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading('password');
    setError('');

    try {
      const response = await auth.login(credentials.username, credentials.password);
      onLogin(response.access_token);
    } catch (error) {
      setError('用户名或密码错误');
    } finally {
      setLoading(null);
    }
  };

  const handleTouchId = async () => {
    setLoading('touchid');
    setError('');

    try {
      const response = await auth.loginWithTouchId();
      onLogin(response.access_token);
    } catch (error) {
      setError(touchIdErrorMessage(error, 'Touch ID 登录失败'));
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="app-bg min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-sky-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <Home className="h-7 w-7 text-white" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">家服务汇总</h1>
          <p className="mt-1 text-sm text-muted-foreground">登录以访问家中的各项服务</p>
        </div>

        <div className="rounded-2xl border bg-card/80 backdrop-blur-xl shadow-xl shadow-black/5 p-6 space-y-4">
          {error && (
            <div className="p-3 text-sm text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-950/40 rounded-lg">
              {error}
            </div>
          )}

          {supportsTouchId && (
            <Button
              type="button"
              className="w-full h-12 rounded-xl text-base"
              disabled={loading !== null}
              onClick={handleTouchId}
            >
              {loading === 'touchid'
                ? <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                : <Fingerprint className="h-5 w-5 mr-2" />}
              使用 Touch ID 登录
            </Button>
          )}

          {supportsTouchId && !showPassword && (
            <button
              type="button"
              onClick={() => setShowPassword(true)}
              className="w-full text-sm text-muted-foreground hover:text-foreground inline-flex items-center justify-center gap-1.5"
            >
              <KeyRound className="h-3.5 w-3.5" />
              使用用户名密码登录
            </button>
          )}

          {showPassword && (
            <form onSubmit={handleSubmit} className="space-y-3">
              {supportsTouchId && (
                <div className="flex items-center gap-3 text-xs text-muted-foreground py-1">
                  <div className="h-px flex-1 bg-border" />或使用密码<div className="h-px flex-1 bg-border" />
                </div>
              )}
              <Input
                id="username"
                placeholder="用户名"
                autoComplete="username"
                className="h-11 rounded-xl"
                value={credentials.username}
                onChange={(e) =>
                  setCredentials(prev => ({ ...prev, username: e.target.value }))
                }
                required
              />
              <Input
                id="password"
                type="password"
                placeholder="密码"
                autoComplete="current-password"
                className="h-11 rounded-xl"
                value={credentials.password}
                onChange={(e) =>
                  setCredentials(prev => ({ ...prev, password: e.target.value }))
                }
                required
              />
              <Button
                type="submit"
                variant={supportsTouchId ? 'outline' : 'default'}
                className="w-full h-11 rounded-xl"
                disabled={loading !== null}
              >
                {loading === 'password' ? '登录中...' : '登录'}
              </Button>
            </form>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          首次使用请先用密码登录，然后在首页绑定 Touch ID
        </p>
      </div>
    </div>
  );
};
