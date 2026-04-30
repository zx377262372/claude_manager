import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { ProviderForm as ProviderFormType } from '../api/types';
import DirectoryPicker from '../components/DirectoryPicker';

const MODEL_SUGGESTIONS = [
  'claude-sonnet-4-1', 'claude-opus-4-1', 'claude-haiku-4-1',
  'kimi-k2.6', 'kimi-k2.5', 'deepseek-v4-pro',
  'gpt-4o', 'gpt-4o-mini', 'gemini-2.5-pro', 'codex',
];

const ARG_SUGGESTIONS = [
  // Claude Code / Claude CLI
  '--model', '--directory', '--verbose', '--quiet',
  '--max-tokens', '--temperature', '--api-key', '--base-url',
  '--system-prompt', '--timeout', '--no-color',
  '--dangerously-skip-permissions',
  '-p',                    // project (Claude Code)
  '--prompt',              // initial prompt
  '--output', '-o',        // output to file
  '--stdin',               // read from stdin
  '--mcp',                 // MCP servers config
  '--fullscreen',          // fullscreen TUI mode
  '--skip-animations',     // skip TUI animations
  '--print',               // print mode (non-interactive)

  // Generic AI CLI flags
  '--stream', '--no-stream',
  '--top-p', '--top-k',
  '--frequency-penalty', '--presence-penalty',
  '--stop', '--stop-sequence',
  '--seed',
  '--context-window',
  '--thinking', '--no-thinking',
  '--tools', '--no-tools',
  '--web-search', '--no-web-search',

  // Common CLI flags
  '--help', '-h',
  '--version', '-v',
  '--config', '-c',
  '--debug',
  '--dry-run',
  '--yes', '-y',
  '--interactive', '-i',
  '--json',                // JSON output
  '--format',
  '--locale',
  '--encoding',
];

const ENV_KEY_SUGGESTIONS = [
  'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'DEEPSEEK_API_KEY',
  'KIMI_API_KEY', 'GEMINI_API_KEY', 'PATH', 'HOME',
  'USERPROFILE', 'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY',
  'NODE_OPTIONS', 'PYTHONPATH', 'CLAUDE_CODE_DEBUG',
];

export default function ProviderForm() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();

  const [form, setForm] = useState<ProviderFormType>({
    name: '',
    cli_command: '',
    working_directory: '',
    arguments: [],
    environment_vars: {},
    model: '',
    api_key: '',
    is_enabled: true,
  });
  const [argInput, setArgInput] = useState('');
  const [envKeyInput, setEnvKeyInput] = useState('');
  const [envValInput, setEnvValInput] = useState('');
  const [editingEnvKey, setEditingEnvKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickerExpanded, setPickerExpanded] = useState(false);

  useEffect(() => {
    if (id) {
      api.getProvider(Number(id)).then((p) => {
        setForm({
          name: p.name,
          cli_command: p.cli_command,
          working_directory: p.working_directory,
          arguments: p.arguments || [],
          environment_vars: p.environment_vars || {},
          model: p.model || '',
          api_key: '',
          is_enabled: p.is_enabled,
        });
      }).catch(() => navigate('/providers'));
    }
  }, [id, navigate]);

  const handleSave = async () => {
    if (!form.name || !form.cli_command) {
      alert('名称和 CLI 命令为必填项');
      return;
    }
    setSaving(true);
    try {
      const data = { ...form };
      if (!data.api_key) delete (data as any).api_key;
      if (isEdit) {
        await api.updateProvider(Number(id), data);
      } else {
        await api.createProvider(data);
      }
      navigate('/providers');
    } catch (e: any) {
      alert(e.message);
    } finally {
      setSaving(false);
    }
  };

  const addArg = () => {
    if (argInput.trim()) {
      setForm({ ...form, arguments: [...form.arguments, argInput.trim()] });
      setArgInput('');
    }
  };

  const addEnvVar = () => {
    if (!envKeyInput.trim()) return;
    const vars = { ...form.environment_vars };
    // If editing an existing key and the key changed, remove the old one
    if (editingEnvKey && editingEnvKey !== envKeyInput.trim()) {
      delete vars[editingEnvKey];
    }
    vars[envKeyInput.trim()] = envValInput;
    setForm({ ...form, environment_vars: vars });
    setEnvKeyInput('');
    setEnvValInput('');
    setEditingEnvKey(null);
  };

  const startEditEnvVar = (key: string, value: string) => {
    setEnvKeyInput(key);
    setEnvValInput(value);
    setEditingEnvKey(key);
  };

  const removeEnvVar = (key: string) => {
    const vars = { ...form.environment_vars };
    delete vars[key];
    setForm({ ...form, environment_vars: vars });
    if (editingEnvKey === key) {
      setEnvKeyInput('');
      setEnvValInput('');
      setEditingEnvKey(null);
    }
  };

  return (
    <div style={{ maxWidth: 640 }}>
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginBottom: 4, letterSpacing: '0.05em' }}>
          {isEdit ? 'EDIT' : 'NEW'}
        </div>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
          {isEdit ? '编辑 Provider' : '新建 Provider'}
        </h1>
      </div>

      <div style={panelStyle}>
        <Field label="名称 *" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
        <Field label="CLI 命令 *" value={form.cli_command} onChange={(v) => setForm({ ...form, cli_command: v })} placeholder="如: claude、codex、gemini" />

        {/* Working directory with picker */}
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>工作目录</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              value={form.working_directory}
              onChange={(e) => setForm({ ...form, working_directory: e.target.value })}
              style={{ ...inputStyle, flex: 1 }}
              placeholder="如: E:\project\my-app"
            />
            <button onClick={() => setPickerExpanded((v) => !v)} style={btnSmall}>
              {pickerExpanded ? '收起' : '浏览'}
            </button>
          </div>
          <DirectoryPicker
            expanded={pickerExpanded}
            initialPath={form.working_directory}
            onSelect={(path) => {
              setForm({ ...form, working_directory: path });
              setPickerExpanded(false);
            }}
            onCancel={() => setPickerExpanded(false)}
          />
        </div>

        <AutocompleteField
          label="模型"
          value={form.model}
          onChange={(v) => setForm({ ...form, model: v })}
          suggestions={MODEL_SUGGESTIONS}
          placeholder="如: kimi-k2.6"
        />
        <Field label="API Key" value={form.api_key} onChange={(v) => setForm({ ...form, api_key: v })} type="password" placeholder={isEdit ? '留空则不修改' : ''} />

        {/* Arguments */}
        <label style={labelStyle}>启动参数</label>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <AutocompleteInput
            value={argInput}
            onChange={setArgInput}
            suggestions={ARG_SUGGESTIONS}
            placeholder="输入参数后按回车或点击添加"
            onKeyDown={(e) => e.key === 'Enter' && addArg()}
            style={{ flex: 1 }}
          />
          <button onClick={addArg} style={btnSmall}>添加</button>
        </div>

        {form.arguments.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 20 }}>
            {form.arguments.map((a, i) => (
              <span key={i} style={tagStyle}>
                {a}
                <span
                  onClick={() => setForm({ ...form, arguments: form.arguments.filter((_, j) => j !== i) })}
                  style={{ marginLeft: 8, cursor: 'pointer', color: 'var(--text-muted)', transition: 'color 0.15s' }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--accent-red)')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
                >
                  ×
                </span>
              </span>
            ))}
          </div>
        )}

        {/* Environment Vars */}
        <label style={labelStyle}>环境变量</label>
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <AutocompleteInput
            value={envKeyInput}
            onChange={setEnvKeyInput}
            suggestions={ENV_KEY_SUGGESTIONS}
            placeholder="KEY"
            style={{ flex: 1 }}
          />
          <input
            value={envValInput}
            onChange={(e) => setEnvValInput(e.target.value)}
            style={{ ...inputStyle, flex: 1 }}
            placeholder="VALUE"
            onKeyDown={(e) => e.key === 'Enter' && addEnvVar()}
          />
          <button onClick={addEnvVar} style={btnSmall}>
            {editingEnvKey ? '更新' : '添加'}
          </button>
        </div>

        {Object.keys(form.environment_vars).length > 0 && (
          <div style={{ marginBottom: 20 }}>
            {Object.entries(form.environment_vars).map(([k, v]) => (
              <div
                key={k}
                style={{
                  ...envRowStyle,
                  cursor: 'pointer',
                  border: editingEnvKey === k ? '1px solid var(--accent-amber)' : '1px solid var(--border)',
                }}
                onClick={() => startEditEnvVar(k, v)}
                onMouseEnter={(e) => {
                  if (editingEnvKey !== k) e.currentTarget.style.background = 'var(--bg-hover)';
                }}
                onMouseLeave={(e) => {
                  if (editingEnvKey !== k) e.currentTarget.style.background = 'var(--bg-primary)';
                }}
              >
                <code style={envCodeStyle}>{k}=</code>
                <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{v}</span>
                <span
                  onClick={(e) => { e.stopPropagation(); removeEnvVar(k); }}
                  style={{ marginLeft: 'auto', cursor: 'pointer', color: 'var(--text-muted)', fontSize: 16, lineHeight: 1 }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--accent-red)')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
                >
                  ×
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Enabled toggle */}
        <label style={toggleStyle}>
          <input
            type="checkbox"
            checked={form.is_enabled}
            onChange={(e) => setForm({ ...form, is_enabled: e.target.checked })}
            style={{ width: 18, height: 18, accentColor: 'var(--accent-amber)', cursor: 'pointer' }}
          />
          <span style={{ fontSize: 14, color: 'var(--text-primary)' }}>启用此 Provider</span>
        </label>

        <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
          <button onClick={handleSave} disabled={saving} style={saveBtnStyle}>
            {saving ? '保存中...' : '保存'}
          </button>
          <button onClick={() => navigate('/providers')} style={cancelBtnStyle}>取消</button>
        </div>
      </div>
    </div>
  );
}

/* ─── Autocomplete Components ─── */

function AutocompleteField({ label, value, onChange, suggestions, placeholder }: {
  label: string; value: string; onChange: (v: string) => void;
  suggestions: string[]; placeholder?: string;
}) {
  return (
    <div style={{ marginBottom: 20 }}>
      <label style={labelStyle}>{label}</label>
      <AutocompleteInput value={value} onChange={onChange} suggestions={suggestions} placeholder={placeholder} />
    </div>
  );
}

function AutocompleteInput({ value, onChange, suggestions, placeholder, onKeyDown, style: extraStyle }: {
  value: string; onChange: (v: string) => void; suggestions: string[];
  placeholder?: string; onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  style?: React.CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = value
    ? suggestions.filter((s) => s.toLowerCase().includes(value.toLowerCase()))
    : suggestions;

  useEffect(() => {
    setHighlight(0);
  }, [value]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) {
      onKeyDown?.(e);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((i) => (i + 1) % filtered.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((i) => (i - 1 + filtered.length) % filtered.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[highlight]) {
        onChange(filtered[highlight]);
        setOpen(false);
      } else {
        onKeyDown?.(e);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    } else {
      onKeyDown?.(e);
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', ...extraStyle }}>
      <input
        type="text"
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        style={{ ...inputStyle, width: '100%' }}
        placeholder={placeholder}
        autoComplete="off"
      />
      {open && filtered.length > 0 && (
        <div style={suggestListStyle}>
          {filtered.map((s, i) => (
            <div
              key={s}
              onMouseEnter={() => setHighlight(i)}
              onClick={() => { onChange(s); setOpen(false); }}
              style={{
                ...suggestItemStyle,
                background: i === highlight ? 'var(--bg-hover)' : 'transparent',
              }}
            >
              {s}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', placeholder }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string;
}) {
  return (
    <div style={{ marginBottom: 20 }}>
      <label style={labelStyle}>{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={inputStyle}
        placeholder={placeholder}
      />
    </div>
  );
}

/* ─── Styles ─── */

const panelStyle: React.CSSProperties = {
  background: 'var(--bg-secondary)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-md)',
  padding: 28,
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 600,
  color: 'var(--text-secondary)',
  marginBottom: 8,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  fontFamily: 'var(--font-mono)',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '10px 14px',
  fontSize: 14,
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-sm)',
  outline: 'none',
  background: 'var(--bg-primary)',
  color: 'var(--text-primary)',
  transition: 'border-color 0.2s, box-shadow 0.2s',
  fontFamily: 'var(--font-body)',
};

const suggestListStyle: React.CSSProperties = {
  position: 'absolute',
  top: 'calc(100% + 4px)',
  left: 0,
  right: 0,
  maxHeight: 220,
  overflow: 'auto',
  background: 'var(--bg-secondary)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-sm)',
  zIndex: 50,
  boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
};

const suggestItemStyle: React.CSSProperties = {
  padding: '8px 14px',
  fontSize: 13,
  cursor: 'pointer',
  color: 'var(--text-primary)',
  borderBottom: '1px solid var(--border)',
  transition: 'background 0.1s',
};

const btnSmall: React.CSSProperties = {
  padding: '10px 16px',
  borderRadius: 'var(--radius-sm)',
  fontSize: 13,
  border: '1px solid var(--border)',
  cursor: 'pointer',
  background: 'var(--bg-tertiary)',
  color: 'var(--text-secondary)',
  fontWeight: 500,
  fontFamily: 'var(--font-body)',
  transition: 'all 0.15s',
  flexShrink: 0,
};

const tagStyle: React.CSSProperties = {
  background: 'var(--bg-tertiary)',
  color: 'var(--accent-amber)',
  padding: '5px 12px',
  borderRadius: 20,
  fontSize: 13,
  fontFamily: 'var(--font-mono)',
  border: '1px solid var(--border)',
  display: 'inline-flex',
  alignItems: 'center',
};

const envRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 12px',
  background: 'var(--bg-primary)',
  borderRadius: 'var(--radius-sm)',
  marginBottom: 6,
  transition: 'background 0.15s',
};

const envCodeStyle: React.CSSProperties = {
  fontFamily: 'var(--font-mono)',
  fontSize: 12,
  color: 'var(--accent-blue)',
  background: 'var(--bg-tertiary)',
  padding: '2px 6px',
  borderRadius: 'var(--radius-sm)',
};

const toggleStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  marginBottom: 8,
  cursor: 'pointer',
};

const saveBtnStyle: React.CSSProperties = {
  padding: '10px 24px',
  borderRadius: 'var(--radius-md)',
  fontSize: 14,
  fontWeight: 700,
  border: 'none',
  cursor: 'pointer',
  background: 'var(--accent-amber)',
  color: '#000',
  fontFamily: 'var(--font-body)',
  transition: 'all 0.2s',
  boxShadow: '0 0 16px rgba(245,158,11,0.2)',
};

const cancelBtnStyle: React.CSSProperties = {
  padding: '10px 24px',
  borderRadius: 'var(--radius-md)',
  fontSize: 14,
  fontWeight: 500,
  border: '1px solid var(--border)',
  cursor: 'pointer',
  background: 'var(--bg-tertiary)',
  color: 'var(--text-secondary)',
  fontFamily: 'var(--font-body)',
  transition: 'all 0.15s',
};
