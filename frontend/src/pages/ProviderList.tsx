import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Provider } from '../api/types';

export default function ProviderList() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const refresh = () => {
    setLoading(true);
    api.listProviders()
      .then(setProviders)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { refresh(); }, []);

  const handleStart = async (providerId: number) => {
    try {
      await api.startInstance(providerId);
      refresh();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除此 Provider？')) return;
    try {
      await api.deleteProvider(id);
      refresh();
    } catch (e: any) {
      alert(e.message);
    }
  };

  return (
    <div>
      {/* Header */}
      <div style={headerWrapStyle}>
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginBottom: 4, letterSpacing: '0.05em' }}>
            TOTAL {providers.length}
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
            Provider 列表
          </h1>
        </div>
        <button onClick={() => navigate('/providers/new')} style={btnPrimaryStyle}>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 16 }}>+</span> 新建 Provider
        </button>
      </div>

      {/* Table */}
      <div style={panelStyle}>
        {loading && (
          <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
            加载中...
          </div>
        )}

        {!loading && (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr style={tableHeaderRowStyle}>
                  <th style={tableHeaderCellStyle}>名称</th>
                  <th style={tableHeaderCellStyle}>CLI 命令</th>
                  <th style={tableHeaderCellStyle}>模型</th>
                  <th style={tableHeaderCellStyle}>工作目录</th>
                  <th style={{ ...tableHeaderCellStyle, width: 220 }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {providers.map((p) => (
                  <tr key={p.id} style={tableRowStyle}>
                    <td style={tableCellStyle}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{
                          width: 32, height: 32, borderRadius: 'var(--radius-sm)',
                          background: p.is_enabled ? 'var(--accent-amber-glow)' : 'var(--bg-tertiary)',
                          border: `1px solid ${p.is_enabled ? 'var(--accent-amber-dim)' : 'var(--border)'}`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700,
                          color: p.is_enabled ? 'var(--accent-amber)' : 'var(--text-muted)',
                          flexShrink: 0,
                        }}>
                          {p.cli_command.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{p.name}</div>
                          {!p.is_enabled && (
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>已禁用</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td style={tableCellStyle}>
                      <code style={codeStyle}>{p.cli_command}</code>
                    </td>
                    <td style={tableCellStyle}>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        {p.model || '—'}
                      </span>
                    </td>
                    <td style={tableCellStyle}>
                      <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                        {p.working_directory || '—'}
                      </span>
                    </td>
                    <td style={tableCellStyle}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <ActionBtn label="启动" variant="green" icon="▶" onClick={() => handleStart(p.id)} disabled={!p.is_enabled} />
                        <ActionBtn label="编辑" variant="blue" icon="✎" onClick={() => navigate(`/providers/${p.id}/edit`)} />
                        <ActionBtn label="日志" variant="gray" icon="◈" onClick={() => navigate(`/providers/${p.id}/logs`)} />
                        <ActionBtn label="删除" variant="red" icon="✕" onClick={() => handleDelete(p.id)} />
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && providers.length === 0 && (
                  <tr>
                    <td colSpan={5} style={emptyCellStyle}>
                      <div style={{ fontSize: 40, marginBottom: 12, opacity: 0.3 }}>◈</div>
                      <div style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 16 }}>
                        暂无 Provider
                      </div>
                      <button onClick={() => navigate('/providers/new')} style={btnPrimaryStyle}>
                        创建第一个 Provider
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function ActionBtn({ label, variant, icon, onClick, disabled }: {
  label: string; variant: string; icon: string; onClick: () => void; disabled?: boolean;
}) {
  const map: Record<string, { color: string; bg: string; border: string; hover: string }> = {
    green: {
      color: 'var(--accent-green)',
      bg: 'rgba(34,197,94,0.08)',
      border: 'rgba(34,197,94,0.2)',
      hover: 'rgba(34,197,94,0.15)',
    },
    blue: {
      color: 'var(--accent-blue)',
      bg: 'rgba(59,130,246,0.08)',
      border: 'rgba(59,130,246,0.2)',
      hover: 'rgba(59,130,246,0.15)',
    },
    gray: {
      color: 'var(--text-secondary)',
      bg: 'var(--bg-tertiary)',
      border: 'var(--border)',
      hover: 'var(--bg-hover)',
    },
    red: {
      color: 'var(--accent-red)',
      bg: 'rgba(239,68,68,0.08)',
      border: 'rgba(239,68,68,0.2)',
      hover: 'rgba(239,68,68,0.15)',
    },
  };
  const v = map[variant] || map.gray;

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '5px 10px',
        borderRadius: 'var(--radius-sm)',
        border: `1px solid ${v.border}`,
        background: v.bg,
        color: disabled ? 'var(--text-muted)' : v.color,
        fontSize: 12,
        fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontFamily: 'var(--font-mono)',
        transition: 'all 0.15s',
        opacity: disabled ? 0.4 : 1,
      }}
      onMouseEnter={(e) => { if (!disabled) e.currentTarget.style.background = v.hover; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = v.bg; }}
    >
      {icon} <span style={{ fontFamily: 'var(--font-body)', fontSize: 12 }}>{label}</span>
    </button>
  );
}

/* ─── Styles ─── */

const headerWrapStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-end',
  marginBottom: 24,
};

const btnPrimaryStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  padding: '10px 20px',
  borderRadius: 'var(--radius-md)',
  border: 'none',
  background: 'var(--accent-amber)',
  color: '#000',
  fontSize: 14,
  fontWeight: 700,
  cursor: 'pointer',
  fontFamily: 'var(--font-body)',
  transition: 'all 0.2s',
  boxShadow: '0 0 16px rgba(245,158,11,0.2)',
};

const panelStyle: React.CSSProperties = {
  background: 'var(--bg-secondary)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-md)',
  overflow: 'hidden',
};

const tableHeaderRowStyle: React.CSSProperties = {
  borderBottom: '1px solid var(--border)',
};

const tableHeaderCellStyle: React.CSSProperties = {
  textAlign: 'left',
  padding: '14px 20px',
  fontSize: 11,
  fontWeight: 600,
  color: 'var(--text-muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  fontFamily: 'var(--font-mono)',
};

const tableRowStyle: React.CSSProperties = {
  borderBottom: '1px solid var(--border)',
  transition: 'background 0.15s',
};

const tableCellStyle: React.CSSProperties = {
  padding: '14px 20px',
  fontSize: 14,
  color: 'var(--text-primary)',
  verticalAlign: 'middle',
};

const codeStyle: React.CSSProperties = {
  fontFamily: 'var(--font-mono)',
  background: 'var(--bg-tertiary)',
  padding: '3px 8px',
  borderRadius: 'var(--radius-sm)',
  fontSize: 12,
  color: 'var(--accent-blue)',
  border: '1px solid var(--border)',
};

const emptyCellStyle: React.CSSProperties = {
  padding: '60px 20px',
  textAlign: 'center',
  color: 'var(--text-muted)',
};
