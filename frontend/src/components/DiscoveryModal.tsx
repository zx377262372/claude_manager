import { useState } from 'react';
import { api } from '../api/client';
import type { DiscoveredConfig } from '../api/types';
import DirectoryPicker from './DirectoryPicker';

interface Props {
  discoveries: DiscoveredConfig[];
  onImport: (id: number, data: {
    name: string;
    cli_command: string;
    working_directory: string;
    model: string;
    api_key: string;
    is_enabled: boolean;
  }) => void;
  onDismiss: (id: number) => void;
  onScan?: (items: DiscoveredConfig[]) => void;
  onClose?: () => void;
}

export default function DiscoveryModal({ discoveries, onImport, onDismiss, onScan, onClose }: Props) {
  const [edits, setEdits] = useState<Record<number, {
    name: string;
    cli_command: string;
    working_directory: string;
    model: string;
    api_key: string;
  }>>(() => {
    const init: Record<number, any> = {};
    for (const d of discoveries) {
      init[d.id] = {
        name: d.proposed_name,
        cli_command: d.proposed_cli_command,
        working_directory: d.proposed_working_directory,
        model: d.proposed_model || '',
        api_key: d.proposed_api_key || '',
      };
    }
    return init;
  });

  const [pickerForId, setPickerForId] = useState<number | null>(null);

  const [scanPath, setScanPath] = useState('');
  const [scanPickerExpanded, setScanPickerExpanded] = useState(false);
  const [scanning, setScanning] = useState(false);

  const updateField = (id: number, field: string, value: string) => {
    setEdits((prev) => ({
      ...prev,
      [id]: { ...prev[id], [field]: value },
    }));
  };

  const handleScan = async () => {
    if (!scanPath.trim()) return;
    setScanning(true);
    try {
      const items = await api.scanDirectory(scanPath.trim());
      if (items.length === 0) {
        alert('未在指定目录发现配置文件');
      } else {
        onScan?.(items);
      }
    } catch (e: any) {
      alert(e.message || '扫描失败');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div style={backdropStyle}>
      <div style={modalStyle}>
        <div style={modalHeaderStyle}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18, color: 'var(--text-primary)', fontWeight: 700 }}>
              发现配置
            </h2>
            <p style={{ margin: '6px 0 0', color: 'var(--text-muted)', fontSize: 13 }}>
              {discoveries.length > 0 ? `检测到 ${discoveries.length} 个待导入配置` : '输入目录路径扫描配置文件'}
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              width: 36, height: 36, borderRadius: '50%',
              background: 'var(--bg-tertiary)',
              border: '1px solid var(--border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 18, color: 'var(--text-muted)', cursor: 'pointer',
              transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = 'var(--text-primary)';
              e.currentTarget.style.borderColor = 'var(--accent-red)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'var(--text-muted)';
              e.currentTarget.style.borderColor = 'var(--border)';
            }}
            title="关闭"
          >
            ✕
          </button>
        </div>

        {/* Scan custom directory */}
        <div style={{ marginBottom: 16, padding: 12, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            扫描指定目录
          </div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <input
              type="text"
              value={scanPath}
              onChange={(e) => setScanPath(e.target.value)}
              placeholder="输入目录路径..."
              style={{ ...fieldInputStyle, flex: 1 }}
            />
            <button onClick={() => setScanPickerExpanded((v) => !v)} style={btnBrowse}>
              {scanPickerExpanded ? '收起' : '浏览'}
            </button>
            <button onClick={handleScan} disabled={scanning || !scanPath.trim()} style={btnScan}>
              {scanning ? '扫描中...' : '扫描'}
            </button>
          </div>
          <DirectoryPicker
            expanded={scanPickerExpanded}
            initialPath={scanPath}
            onSelect={(path) => { setScanPath(path); setScanPickerExpanded(false); }}
            onCancel={() => setScanPickerExpanded(false)}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: '55vh', overflow: 'auto', paddingRight: 4 }}>
          {discoveries.map((d) => {
            const e = edits[d.id];
            const isProject = d.source_type === 'claude_project';
            return (
              <div key={d.id} style={cardStyle}>
                <div style={cardHeaderStyle}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 16 }}>{isProject ? '📁' : '⚙️'}</span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>
                        {isProject ? '项目' : '全局配置'}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                        {d.source_path}
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 16px' }}>
                  <div style={fieldRowStyle}>
                    <label style={fieldLabelStyle}>名称</label>
                    <input
                      style={fieldInputStyle}
                      value={e.name}
                      onChange={(ev) => updateField(d.id, 'name', ev.target.value)}
                    />
                  </div>

                  <div style={fieldRowStyle}>
                    <label style={fieldLabelStyle}>CLI</label>
                    <input
                      style={fieldInputStyle}
                      value={e.cli_command}
                      onChange={(ev) => updateField(d.id, 'cli_command', ev.target.value)}
                    />
                  </div>

                  <div style={fieldRowStyle}>
                    <label style={fieldLabelStyle}>目录</label>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          style={{ ...fieldInputStyle, flex: 1 }}
                          value={e.working_directory}
                          onChange={(ev) => updateField(d.id, 'working_directory', ev.target.value)}
                          placeholder="可选"
                        />
                        <button onClick={() => setPickerForId((prev) => (prev === d.id ? null : d.id))} style={btnBrowse}>
                          {pickerForId === d.id ? '收起' : '浏览'}
                        </button>
                      </div>
                      <DirectoryPicker
                        expanded={pickerForId === d.id}
                        initialPath={e.working_directory}
                        onSelect={(path) => {
                          updateField(d.id, 'working_directory', path);
                          setPickerForId(null);
                        }}
                        onCancel={() => setPickerForId(null)}
                      />
                    </div>
                  </div>

                  <div style={fieldRowStyle}>
                    <label style={fieldLabelStyle}>模型</label>
                    <input
                      style={fieldInputStyle}
                      value={e.model}
                      onChange={(ev) => updateField(d.id, 'model', ev.target.value)}
                      placeholder="如: claude-sonnet-4-1"
                    />
                  </div>

                  <div style={fieldRowStyle}>
                    <label style={fieldLabelStyle}>Key</label>
                    <input
                      style={fieldInputStyle}
                      type="password"
                      value={e.api_key}
                      onChange={(ev) => updateField(d.id, 'api_key', ev.target.value)}
                      placeholder="留空则不设置"
                    />
                  </div>
                </div>

                <div style={cardActionsStyle}>
                  <button
                    style={btnDismiss}
                    onClick={() => onDismiss(d.id)}
                  >
                    忽略
                  </button>
                  <button
                    style={btnImport}
                    onClick={() =>
                      onImport(d.id, {
                        name: e.name,
                        cli_command: e.cli_command,
                        working_directory: e.working_directory,
                        model: e.model,
                        api_key: e.api_key,
                        is_enabled: true,
                      })
                    }
                  >
                    确认添加
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
}

/* ─── Styles ─── */

const backdropStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(5, 5, 8, 0.7)',
  backdropFilter: 'blur(4px)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
  padding: 24,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--bg-secondary)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-lg)',
  padding: 24,
  width: '100%',
  maxWidth: 520,
  boxShadow: '0 24px 48px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.03)',
  display: 'flex',
  flexDirection: 'column',
  maxHeight: '85vh',
};

const modalHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 20,
  paddingBottom: 16,
  borderBottom: '1px solid var(--border)',
};

const cardStyle: React.CSSProperties = {
  background: 'var(--bg-tertiary)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-md)',
  overflow: 'hidden',
  flexShrink: 0,
};

const cardHeaderStyle: React.CSSProperties = {
  padding: '12px 16px',
  borderBottom: '1px solid var(--border)',
  background: 'var(--bg-secondary)',
};

const cardActionsStyle: React.CSSProperties = {
  display: 'flex',
  gap: 8,
  justifyContent: 'flex-end',
  padding: '10px 16px',
  borderTop: '1px solid var(--border)',
  background: 'var(--bg-secondary)',
};

const fieldRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
};

const fieldLabelStyle: React.CSSProperties = {
  width: 44,
  fontSize: 11,
  fontWeight: 600,
  color: 'var(--text-muted)',
  flexShrink: 0,
  textAlign: 'right',
  fontFamily: 'var(--font-mono)',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
};

const fieldInputStyle: React.CSSProperties = {
  flex: 1,
  padding: '7px 10px',
  fontSize: 13,
  borderRadius: 'var(--radius-sm)',
  border: '1px solid var(--border)',
  outline: 'none',
  background: 'var(--bg-primary)',
  color: 'var(--text-primary)',
  fontFamily: 'var(--font-body)',
};

const btnBrowse: React.CSSProperties = {
  padding: '7px 12px',
  borderRadius: 'var(--radius-sm)',
  fontSize: 12,
  border: '1px solid var(--border)',
  cursor: 'pointer',
  background: 'var(--bg-secondary)',
  color: 'var(--text-secondary)',
  fontWeight: 500,
  flexShrink: 0,
};

const btnScan: React.CSSProperties = {
  padding: '7px 16px',
  borderRadius: 'var(--radius-sm)',
  fontSize: 13,
  fontWeight: 600,
  border: '1px solid var(--accent-amber)',
  background: 'transparent',
  color: 'var(--accent-amber)',
  cursor: 'pointer',
  transition: 'all 0.15s',
  whiteSpace: 'nowrap',
};

const btnDismiss: React.CSSProperties = {
  padding: '7px 14px',
  borderRadius: 'var(--radius-sm)',
  fontSize: 13,
  fontWeight: 500,
  border: '1px solid var(--border)',
  background: 'var(--bg-tertiary)',
  color: 'var(--text-muted)',
  cursor: 'pointer',
  transition: 'all 0.15s',
};

const btnImport: React.CSSProperties = {
  padding: '7px 16px',
  borderRadius: 'var(--radius-sm)',
  fontSize: 13,
  fontWeight: 700,
  border: 'none',
  background: 'var(--accent-amber)',
  color: '#000',
  cursor: 'pointer',
  transition: 'all 0.15s',
  boxShadow: '0 0 12px rgba(245,158,11,0.2)',
};
