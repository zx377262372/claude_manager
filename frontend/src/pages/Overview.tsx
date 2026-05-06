import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Provider, Instance } from '../api/types';

interface OverviewProps {
  onCheckDiscoveries?: () => void;
  onOpenDiscoveryScan?: () => void;
}

export default function Overview({ onCheckDiscoveries, onOpenDiscoveryScan }: OverviewProps) {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [instances, setInstances] = useState<Instance[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    api.listProviders().then(setProviders).catch(console.error);
    api.listInstances().then(setInstances).catch(console.error);
  }, []);

  const runningCount = instances.filter((i) => i.status === 'running').length;
  const stoppedCount = instances.filter((i) => i.status === 'stopped').length;
  const errorCount = instances.filter((i) => i.status === 'error').length;

  return (
    <div>
      {/* Stats */}
      <div style={statsGridStyle}>
        <StatCard label="Provider 总数" value={providers.length} accent="amber" icon="P" />
        <StatCard label="运行中" value={runningCount} accent="green" icon="R" />
        <StatCard label="已停止" value={stoppedCount} accent="muted" icon="S" />
        <StatCard label="异常" value={errorCount} accent="red" icon="E" />
      </div>

      {(onCheckDiscoveries || onOpenDiscoveryScan) && (
        <div style={{ marginBottom: 24, display: 'flex', gap: 12 }}>
          {onCheckDiscoveries && (
            <button style={scanBtnStyle} onClick={onCheckDiscoveries}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 14 }}>↻</span>
              扫描新配置
            </button>
          )}
          {onOpenDiscoveryScan && (
            <button style={scanBtnStyle} onClick={onOpenDiscoveryScan}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 14 }}>📂</span>
              扫描指定目录
            </button>
          )}
        </div>
      )}

      {/* Provider Status Table */}
      <div style={panelStyle}>
        <div style={panelHeaderStyle}>
          <h2 style={panelTitleStyle}>Provider 状态</h2>
          <button style={panelActionStyle} onClick={() => navigate('/providers')}>
            查看全部 →
          </button>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr style={tableHeaderRowStyle}>
                <th style={tableHeaderCellStyle}>名称</th>
                <th style={tableHeaderCellStyle}>CLI 命令</th>
                <th style={tableHeaderCellStyle}>工作目录</th>
                <th style={tableHeaderCellStyle}>状态</th>
              </tr>
            </thead>
            <tbody>
              {providers.map((p) => {
                const inst = instances.find((i) => i.config_id === p.id);
                const status = inst?.status || 'stopped';
                return (
                  <tr
                    key={p.id}
                    style={tableRowStyle}
                    onClick={() => navigate(`/providers/${p.id}/logs`)}
                  >
                    <td style={tableCellStyle}>
                      <span style={{ fontWeight: 600 }}>{p.name}</span>
                    </td>
                    <td style={tableCellStyle}>
                      <code style={codeStyle}>{p.cli_command}</code>
                    </td>
                    <td style={tableCellStyle}>
                      <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                        {p.working_directory || '—'}
                      </span>
                    </td>
                    <td style={tableCellStyle}>
                      <StatusBadge status={status} />
                    </td>
                  </tr>
                );
              })}
              {providers.length === 0 && (
                <tr>
                  <td colSpan={4} style={emptyCellStyle}>
                    暂无 Provider，请前往新建
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, accent, icon }: { label: string; value: number; accent: string; icon: string }) {
  const accentMap: Record<string, { color: string; glow: string }> = {
    amber: { color: 'var(--accent-amber)', glow: 'rgba(245,158,11,0.12)' },
    green: { color: 'var(--accent-green)', glow: 'rgba(34,197,94,0.12)' },
    muted: { color: 'var(--text-muted)', glow: 'rgba(90,90,106,0.15)' },
    red: { color: 'var(--accent-red)', glow: 'rgba(239,68,68,0.12)' },
  };
  const a = accentMap[accent] || accentMap.muted;

  return (
    <div style={{ ...statCardStyle, boxShadow: `inset 0 1px 0 0 ${a.glow}, 0 2px 8px rgba(0,0,0,0.2)` }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500, letterSpacing: '0.03em' }}>
          {label}
        </span>
        <span style={{
          width: 28, height: 28, borderRadius: 'var(--radius-sm)',
          background: a.glow, color: a.color,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 700,
        }}>
          {icon}
        </span>
      </div>
      <div style={{ fontSize: 36, fontWeight: 700, color: a.color, fontFamily: 'var(--font-mono)', lineHeight: 1 }}>
        {value}
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { color: string; bg: string; label: string; dot?: boolean }> = {
    running: { color: 'var(--accent-green)', bg: 'rgba(34,197,94,0.12)', label: '运行中', dot: true },
    stopped: { color: 'var(--text-muted)', bg: 'rgba(90,90,106,0.15)', label: '已停止' },
    error: { color: 'var(--accent-red)', bg: 'rgba(239,68,68,0.12)', label: '异常' },
  };
  const s = map[status] || map.stopped;

  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      background: s.bg, color: s.color,
      padding: '4px 10px', borderRadius: 20,
      fontSize: 12, fontWeight: 600,
      fontFamily: 'var(--font-mono)',
    }}>
      {s.dot && <span style={{
        width: 6, height: 6, borderRadius: '50%',
        background: s.color,
        boxShadow: `0 0 6px ${s.color}`,
        animation: 'pulse-glow 2s ease-in-out infinite',
      }} />}
      {s.label}
    </span>
  );
}

/* ─── Styles ─── */

const statsGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(4, 1fr)',
  gap: 16,
  marginBottom: 24,
};

const statCardStyle: React.CSSProperties = {
  background: 'var(--bg-secondary)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-md)',
  padding: 20,
  transition: 'transform 0.2s, box-shadow 0.2s',
};

const scanBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 16px',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border)',
  background: 'var(--bg-secondary)',
  color: 'var(--text-secondary)',
  fontSize: 13,
  fontWeight: 500,
  cursor: 'pointer',
  transition: 'all 0.2s',
  fontFamily: 'var(--font-body)',
};

const panelStyle: React.CSSProperties = {
  background: 'var(--bg-secondary)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-md)',
  overflow: 'hidden',
};

const panelHeaderStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '16px 20px',
  borderBottom: '1px solid var(--border)',
};

const panelTitleStyle: React.CSSProperties = {
  fontSize: 15,
  fontWeight: 600,
  color: 'var(--text-primary)',
  margin: 0,
};

const panelActionStyle: React.CSSProperties = {
  fontSize: 13,
  color: 'var(--accent-amber)',
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  fontWeight: 500,
  fontFamily: 'var(--font-body)',
  transition: 'opacity 0.2s',
};

const tableHeaderRowStyle: React.CSSProperties = {
  borderBottom: '1px solid var(--border)',
};

const tableHeaderCellStyle: React.CSSProperties = {
  textAlign: 'left',
  padding: '12px 20px',
  fontSize: 12,
  fontWeight: 600,
  color: 'var(--text-muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  fontFamily: 'var(--font-mono)',
};

const tableRowStyle: React.CSSProperties = {
  borderBottom: '1px solid var(--border)',
  cursor: 'pointer',
  transition: 'background 0.15s',
};

const tableCellStyle: React.CSSProperties = {
  padding: '14px 20px',
  fontSize: 14,
  color: 'var(--text-primary)',
};

const codeStyle: React.CSSProperties = {
  fontFamily: 'var(--font-mono)',
  background: 'var(--bg-tertiary)',
  padding: '3px 8px',
  borderRadius: 'var(--radius-sm)',
  fontSize: 13,
  color: 'var(--accent-blue)',
  border: '1px solid var(--border)',
};

const emptyCellStyle: React.CSSProperties = {
  padding: '40px 20px',
  textAlign: 'center',
  color: 'var(--text-muted)',
  fontSize: 14,
};
