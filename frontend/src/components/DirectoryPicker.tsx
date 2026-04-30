import { useEffect, useState } from 'react';
import { api } from '../api/client';

interface Props {
  expanded: boolean;
  initialPath?: string;
  onSelect: (path: string) => void;
  onCancel: () => void;
}

export default function DirectoryPicker({ expanded, initialPath, onSelect, onCancel }: Props) {
  const [path, setPath] = useState(initialPath || '__computer__');
  const [items, setItems] = useState<{ name: string; is_dir: boolean }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = async (target: string) => {
    setLoading(true);
    setError('');
    try {
      const data = await api.browseDirectory(target);
      setPath(data.path);
      setItems(data.items);
    } catch (e: any) {
      setError(e.message || '无法读取目录');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (expanded) {
      load(initialPath || '__computer__');
    }
  }, [expanded]);

  const goUp = () => {
    if (path === '__computer__') return;
    const parent = path.replace(/[\\/][^\\/]+$/, '');
    if (parent === path) {
      // Already at root (e.g., E:\)
      load('__computer__');
    } else {
      load(parent || '__computer__');
    }
  };

  const enterDir = (name: string) => {
    if (path === '__computer__') {
      load(name);
      return;
    }
    const sep = path.includes('/') && !path.includes('\\') ? '/' : '\\';
    const next = path ? `${path}${path.endsWith(sep) ? '' : sep}${name}` : name;
    load(next);
  };

  if (!expanded) return null;

  const isComputer = path === '__computer__';

  const breadcrumbs = isComputer
    ? ['我的电脑']
    : ['我的电脑', ...path.split(/[\\/]/).filter(Boolean)];

  return (
    <div style={containerStyle}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {breadcrumbs.map((crumb, i) => (
            <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {i > 0 && <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>&gt;</span>}
              <button
                onClick={() => {
                  if (i === 0) load('__computer__');
                  else {
                    const parts = path.split(/[\\/]/).filter(Boolean);
                    const target = parts.slice(0, i).join('\\');
                    load(target || '__computer__');
                  }
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '2px 4px',
                  color: i === breadcrumbs.length - 1 ? 'var(--text-primary)' : 'var(--accent-amber)',
                  fontSize: 12,
                  cursor: 'pointer',
                  fontFamily: 'var(--font-body)',
                  fontWeight: i === breadcrumbs.length - 1 ? 600 : 400,
                }}
              >
                {crumb}
              </button>
            </span>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={onCancel} style={btnOutlineSmall}>取消</button>
          <button onClick={() => onSelect(isComputer ? '' : path)} style={btnPrimarySmall}>
            选择当前目录
          </button>
        </div>
      </div>

      {loading && (
        <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
          加载中...
        </div>
      )}

      {error && (
        <div style={{ color: 'var(--accent-red)', fontSize: 13, marginBottom: 10, padding: '8px 12px', background: 'rgba(239,68,68,0.08)', borderRadius: 'var(--radius-sm)' }}>
          {error}
        </div>
      )}

      {!loading && (
        <div style={listContainerStyle}>
          {!isComputer && (
            <div
              onClick={goUp}
              style={listItemStyle(true)}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--text-secondary)' }}>..</span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>上级目录</span>
            </div>
          )}
          {items.map((item) => (
            <div
              key={item.name}
              onClick={() => item.is_dir && enterDir(item.name)}
              style={{
                ...listItemStyle(item.is_dir),
                cursor: item.is_dir ? 'pointer' : 'default',
                opacity: item.is_dir ? 1 : 0.5,
              }}
              onMouseEnter={(e) => item.is_dir && (e.currentTarget.style.background = 'var(--bg-hover)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <span style={{ fontSize: 14 }}>{isComputer ? '💿' : item.is_dir ? '📁' : '📄'}</span>
              <span style={{
                fontSize: 13,
                color: item.is_dir ? 'var(--text-primary)' : 'var(--text-muted)',
                fontFamily: item.is_dir ? 'var(--font-body)' : 'var(--font-mono)',
              }}>
                {item.name}
              </span>
            </div>
          ))}
          {items.length === 0 && (
            <div style={{ padding: '24px 12px', color: 'var(--text-muted)', fontSize: 13, textAlign: 'center' }}>
              空目录
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Styles ─── */

const containerStyle: React.CSSProperties = {
  marginTop: 10,
  padding: 14,
  background: 'var(--bg-primary)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-md)',
};

const listContainerStyle: React.CSSProperties = {
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-sm)',
  maxHeight: 280,
  overflow: 'auto',
  background: 'var(--bg-secondary)',
};

const listItemStyle = (_isClickable: boolean): React.CSSProperties => ({
  padding: '8px 12px',
  fontSize: 13,
  borderBottom: '1px solid var(--border)',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  transition: 'background 0.1s',
});

const btnOutlineSmall: React.CSSProperties = {
  padding: '6px 12px',
  borderRadius: 'var(--radius-sm)',
  fontSize: 12,
  fontWeight: 500,
  border: '1px solid var(--border)',
  background: 'var(--bg-tertiary)',
  color: 'var(--text-secondary)',
  cursor: 'pointer',
};

const btnPrimarySmall: React.CSSProperties = {
  padding: '6px 12px',
  borderRadius: 'var(--radius-sm)',
  fontSize: 12,
  fontWeight: 700,
  border: 'none',
  background: 'var(--accent-amber)',
  color: '#000',
  cursor: 'pointer',
};
