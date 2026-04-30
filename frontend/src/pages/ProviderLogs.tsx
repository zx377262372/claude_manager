import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { LogEntry, Provider, Instance } from '../api/types';
import { useWebSocket } from '../hooks/useWebSocket';

export default function ProviderLogs() {
  const { id } = useParams<{ id: string }>();
  const providerId = Number(id);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [instanceId, setInstanceId] = useState<number | null>(null);
  const [dbLogs, setDbLogs] = useState<LogEntry[]>([]);
  const [watch, setWatch] = useState(true);
  const logEndRef = useRef<HTMLDivElement>(null);

  const { logs: wsLogs, status, exitCode, clearLogs } = useWebSocket(watch ? instanceId : null);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      api.getProvider(providerId),
      api.listInstances(providerId),
    ]).then(([p, instances]) => {
      setProvider(p);
      const running = instances.find((i: Instance) => i.status === 'running');
      setInstanceId(running?.id ?? instances[0]?.id ?? null);
    }).catch(console.error);
  }, [id, providerId]);

  useEffect(() => {
    if (!instanceId) return;
    api.getLogs(instanceId).then(setDbLogs).catch(console.error);
  }, [instanceId]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [wsLogs]);

  const allLogs: Array<{ level: string; message: string; source: string }> = [
    ...dbLogs.map((l) => ({ level: l.level, message: l.message, source: 'db' })),
    ...wsLogs.map((l) => ({ ...l, source: 'ws' })),
  ];

  return (
    <div>
      <div style={headerWrapStyle}>
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginBottom: 4, letterSpacing: '0.05em' }}>
            LOGS
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
            {provider?.name || `#${id}`}
          </h1>
        </div>

        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <label style={toggleStyle}>
            <input
              type="checkbox"
              checked={watch}
              onChange={(e) => setWatch(e.target.checked)}
              style={{ width: 16, height: 16, accentColor: 'var(--accent-amber)', cursor: 'pointer' }}
            />
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>实时跟踪</span>
          </label>

          {status && (
            <span style={{
              background: status === 'running' ? 'rgba(34,197,94,0.12)' : 'var(--bg-tertiary)',
              color: status === 'running' ? 'var(--accent-green)' : 'var(--text-muted)',
              padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600,
              fontFamily: 'var(--font-mono)', border: '1px solid var(--border)',
            }}>
              {status === 'running' ? '● 运行中' : '○ 已停止'}
              {exitCode !== null && ` (exit: ${exitCode})`}
            </span>
          )}

          <button onClick={clearLogs} style={btnSmall}>清屏</button>
        </div>
      </div>

      <div style={terminalStyle}>
        <div style={terminalHeaderStyle}>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
            TERMINAL OUTPUT
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--accent-red)', opacity: 0.5 }} />
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--accent-amber)', opacity: 0.5 }} />
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--accent-green)', opacity: 0.5 }} />
          </div>
        </div>

        <div style={terminalBodyStyle}>
          {allLogs.length === 0 && (
            <div style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
              暂无日志。启动 Provider 后日志将在此显示。
            </div>
          )}
          {allLogs.map((log, i) => (
            <div key={i} style={{
              color: log.level === 'error' ? '#f87171' : log.level === 'warn' ? '#fbbf24' : '#a1a1aa',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
              fontSize: 13,
              lineHeight: 1.7,
              marginBottom: 2,
            }}>
              {log.message}
            </div>
          ))}
          <div ref={logEndRef} />
        </div>
      </div>
    </div>
  );
}

/* ─── Styles ─── */

const headerWrapStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-end',
  marginBottom: 20,
};

const toggleStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  cursor: 'pointer',
};

const btnSmall: React.CSSProperties = {
  padding: '6px 14px',
  borderRadius: 'var(--radius-sm)',
  fontSize: 12,
  border: '1px solid var(--border)',
  cursor: 'pointer',
  background: 'var(--bg-tertiary)',
  color: 'var(--text-secondary)',
  fontWeight: 500,
  fontFamily: 'var(--font-body)',
  transition: 'all 0.15s',
};

const terminalStyle: React.CSSProperties = {
  background: '#0d0d12',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-md)',
  overflow: 'hidden',
  boxShadow: 'inset 0 0 40px rgba(0,0,0,0.5)',
};

const terminalHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '10px 16px',
  background: 'var(--bg-secondary)',
  borderBottom: '1px solid var(--border)',
};

const terminalBodyStyle: React.CSSProperties = {
  padding: 16,
  minHeight: 400,
  maxHeight: 'calc(100vh - 220px)',
  overflow: 'auto',
  fontFamily: 'var(--font-mono)',
};
