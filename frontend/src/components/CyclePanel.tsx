import React, { useEffect, useRef, useState } from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import {
  cycle, CycleStatus, CycleRun, CycleLogFile,
} from '../lib/api';
import {
  ArrowLeft, RefreshCw, Play, Trash2, RotateCw, Server, Clock,
  Lock, Loader2, CheckCircle2, XCircle, ScrollText, History,
} from 'lucide-react';

// What each mode does — shown in the confirm dialog. These are real, costly,
// and (down/rotate) destructive AWS + router operations, so never fire without
// an explicit confirm.
const MODE_INFO: Record<string, { label: string; desc: string; icon: any; variant: any }> = {
  up: { label: '新建 (up)', desc: '新建一台全新落地节点并将路由器切过去。', icon: Play, variant: 'default' },
  down: { label: '删除 (down)', desc: '删除当前落地节点，路由器回退到 CF 备用线路。此操作会销毁实例。', icon: Trash2, variant: 'destructive' },
  rotate: { label: '轮换 (rotate)', desc: '先建新节点、切换路由器，验证通过后再删除旧节点（换 IP/密钥）。', icon: RotateCw, variant: 'default' },
};

function StatusBadge({ status }: { status: CycleRun['status'] }) {
  if (status === 'running')
    return <span className="inline-flex items-center gap-1 text-xs text-blue-600"><Loader2 className="h-3 w-3 animate-spin" />运行中</span>;
  if (status === 'success')
    return <span className="inline-flex items-center gap-1 text-xs text-green-600"><CheckCircle2 className="h-3 w-3" />成功</span>;
  return <span className="inline-flex items-center gap-1 text-xs text-red-600"><XCircle className="h-3 w-3" />失败</span>;
}

export const CyclePanel: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [status, setStatus] = useState<CycleStatus | null>(null);
  const [runs, setRuns] = useState<CycleRun[]>([]);
  const [logs, setLogs] = useState<CycleLogFile[]>([]);
  const [proto, setProto] = useState('anytls_hy2');
  const [consoleText, setConsoleText] = useState('');
  const [consoleTitle, setConsoleTitle] = useState('执行日志');
  const [streaming, setStreaming] = useState(false);
  const [confirmMode, setConfirmMode] = useState<string | null>(null);
  const [error, setError] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const consoleRef = useRef<HTMLPreElement | null>(null);

  const refreshMeta = async () => {
    try {
      const [s, r, l] = await Promise.all([cycle.status(), cycle.runs(), cycle.logs()]);
      setStatus(s); setRuns(r); setLogs(l);
    } catch (e: any) {
      setError(e?.response?.data?.detail || e?.message || '加载失败');
    }
  };

  useEffect(() => {
    refreshMeta();
    const t = setInterval(() => { if (!streaming) refreshMeta(); }, 10000);
    return () => { clearInterval(t); abortRef.current?.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streaming]);

  useEffect(() => {
    if (consoleRef.current) consoleRef.current.scrollTop = consoleRef.current.scrollHeight;
  }, [consoleText]);

  const follow = (id: string, initial = '') => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setConsoleText(initial);
    setConsoleTitle(`执行日志 · ${id}`);
    setStreaming(true);
    cycle.stream(
      id,
      (line) => setConsoleText((prev) => prev + line),
      () => { setStreaming(false); refreshMeta(); },
      ac.signal,
    );
  };

  const doRun = async (mode: string) => {
    setConfirmMode(null);
    setError('');
    try {
      const run = await cycle.run(proto, mode);
      setRuns((prev) => [run, ...prev]);
      follow(run.id);
    } catch (e: any) {
      setError(e?.response?.data?.detail || e?.message || '启动失败');
    }
  };

  const openRun = async (run: CycleRun) => {
    if (run.status === 'running') { follow(run.id); return; }
    abortRef.current?.abort();
    setStreaming(false);
    try {
      const detail = await cycle.runDetail(run.id);
      setConsoleTitle(`回溯 · ${run.id}`);
      setConsoleText(detail.log || '(空)');
    } catch (e: any) {
      setError(e?.response?.data?.detail || e?.message || '读取失败');
    }
  };

  const openLog = async (name: string) => {
    abortRef.current?.abort();
    setStreaming(false);
    try {
      const { content } = await cycle.logContent(name);
      setConsoleTitle(`历史日志 · ${name}`);
      setConsoleText(content || '(空)');
    } catch (e: any) {
      setError(e?.response?.data?.detail || e?.message || '读取失败');
    }
  };

  const busy = streaming || !!status?.active;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="icon" onClick={onBack}><ArrowLeft className="h-4 w-4" /></Button>
            <h1 className="text-2xl font-bold">节点循环 · Cycle</h1>
          </div>
          <Button variant="outline" onClick={refreshMeta}><RefreshCw className="h-4 w-4 mr-2" />刷新</Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        {error && (
          <div className="rounded-md border border-red-300 bg-red-50 text-red-700 px-4 py-2 text-sm">{error}</div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: status + controls */}
          <div className="space-y-6">
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-lg flex items-center gap-2"><Server className="h-5 w-5" />状态</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">区域</span><span>{status?.region || '—'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">运行锁</span>
                  <span className={status?.lock_held ? 'text-amber-600 inline-flex items-center gap-1' : 'text-green-600 inline-flex items-center gap-1'}>
                    <Lock className="h-3 w-3" />{status?.lock_held ? '占用中' : '空闲'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">当前任务</span>
                  <span>{status?.active
                    ? <span className="inline-flex items-center gap-1 text-blue-600"><Loader2 className="h-3 w-3 animate-spin" />{status.active}</span>
                    : <span className="text-muted-foreground">无</span>}</span>
                </div>
                <div className="pt-2">
                  <div className="text-muted-foreground mb-1">在线实例</div>
                  {status?.instances?.length ? status.instances.map((i) => (
                    <div key={i.name} className="flex items-center justify-between py-1 border-t first:border-t-0">
                      <span className="font-medium">{i.name}</span>
                      <span className="text-muted-foreground">{i.proto}</span>
                      <span className="font-mono text-xs">{i.ip}</span>
                      <span className={i.state === 'running' ? 'text-green-600 text-xs' : 'text-amber-600 text-xs'}>{i.state}</span>
                    </div>
                  )) : <div className="text-muted-foreground">无</div>}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-lg">手动执行</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm text-muted-foreground">协议</label>
                  <select
                    className="mt-1 w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                    value={proto}
                    onChange={(e) => setProto(e.target.value)}
                    disabled={busy}
                  >
                    {(status?.protos || ['anytls_hy2']).map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {['up', 'down', 'rotate'].map((m) => {
                    const info = MODE_INFO[m];
                    const Icon = info.icon;
                    return (
                      <Button key={m} variant={info.variant} disabled={busy} onClick={() => setConfirmMode(m)}>
                        <Icon className="h-4 w-4 mr-2" />{info.label}
                      </Button>
                    );
                  })}
                </div>
                {busy && <p className="text-xs text-muted-foreground">有任务正在运行，执行按钮已锁定。</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-lg flex items-center gap-2"><Clock className="h-5 w-5" />定时计划</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-sm">
                {status?.cron?.map((c, idx) => (
                  <div key={idx} className="flex items-center justify-between py-1 border-t first:border-t-0">
                    <span className="text-muted-foreground">{c.when}</span>
                    <span className="font-mono text-xs">{c.cmd}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Middle+Right: console */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <ScrollText className="h-5 w-5" />{consoleTitle}
                  {streaming && <Loader2 className="h-4 w-4 animate-spin text-blue-600" />}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <pre
                  ref={consoleRef}
                  className="h-[52vh] overflow-auto rounded-md bg-zinc-950 text-zinc-100 text-xs font-mono p-4 whitespace-pre-wrap break-words"
                >{consoleText || '选择一次执行或历史日志查看全流程回溯，或点击上方按钮发起执行。'}</pre>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-lg flex items-center gap-2"><History className="h-5 w-5" />执行历史</CardTitle></CardHeader>
                <CardContent>
                  <div className="max-h-72 overflow-auto divide-y">
                    {runs.length ? runs.map((r) => (
                      <button key={r.id} onClick={() => openRun(r)}
                        className="w-full text-left py-2 px-1 hover:bg-accent rounded flex items-center justify-between gap-2">
                        <span className="font-mono text-xs truncate">{r.id}</span>
                        <StatusBadge status={r.status} />
                      </button>
                    )) : <div className="text-sm text-muted-foreground py-2">暂无执行记录</div>}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-lg flex items-center gap-2"><ScrollText className="h-5 w-5" />历史日志</CardTitle></CardHeader>
                <CardContent>
                  <div className="max-h-72 overflow-auto divide-y">
                    {logs.length ? logs.map((l) => (
                      <button key={l.name} onClick={() => openLog(l.name)}
                        className="w-full text-left py-2 px-1 hover:bg-accent rounded flex items-center justify-between gap-2">
                        <span className="font-mono text-xs truncate">{l.name}</span>
                        <span className="text-xs text-muted-foreground">{(l.size / 1024).toFixed(1)}KB</span>
                      </button>
                    )) : <div className="text-sm text-muted-foreground py-2">暂无日志</div>}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>

      {/* Confirm dialog */}
      {confirmMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setConfirmMode(null)}>
          <Card className="w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
            <CardHeader><CardTitle>确认执行：{MODE_INFO[confirmMode].label}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm">协议 <span className="font-mono">{proto}</span></p>
              <p className="text-sm text-muted-foreground">{MODE_INFO[confirmMode].desc}</p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setConfirmMode(null)}>取消</Button>
                <Button variant={MODE_INFO[confirmMode].variant} onClick={() => doRun(confirmMode)}>确认执行</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
