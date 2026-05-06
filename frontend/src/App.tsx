import { useEffect, useState } from 'react';
import { Routes, Route, NavLink, useLocation } from 'react-router-dom';
import { api } from './api/client';
import type { DiscoveredConfig } from './api/types';
import Overview from './pages/Overview';
import ProviderList from './pages/ProviderList';
import ProviderForm from './pages/ProviderForm';
import ProviderLogs from './pages/ProviderLogs';
import DiscoveryModal from './components/DiscoveryModal';

function App() {
  const [discoveries, setDiscoveries] = useState<DiscoveredConfig[]>([]);
  const [showDiscovery, setShowDiscovery] = useState(false);
  const location = useLocation();

  const fetchDiscoveries = () => {
    api.listPendingDiscoveries()
      .then((items) => {
        setDiscoveries(items);
        if (items.length > 0) {
          setShowDiscovery(true);
        }
      })
      .catch(() => { /* ignore */ });
  };

  useEffect(() => {
    fetchDiscoveries();
  }, []);

  const handleImport = async (id: number, data: any) => {
    try {
      await api.importDiscovery(id, data);
      const remaining = discoveries.filter((d) => d.id !== id);
      setDiscoveries(remaining);
      if (remaining.length === 0) setShowDiscovery(false);
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleDismiss = async (id: number) => {
    try {
      await api.dismissDiscovery(id);
      const remaining = discoveries.filter((d) => d.id !== id);
      setDiscoveries(remaining);
      if (remaining.length === 0) setShowDiscovery(false);
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleScan = (items: DiscoveredConfig[]) => {
    setDiscoveries((prev) => {
      const existingIds = new Set(prev.map((d) => d.id));
      const newItems = items.filter((d) => !existingIds.has(d.id));
      return [...prev, ...newItems];
    });
  };

  const navItems = [
    { to: '/', icon: '◈', label: '总览' },
    { to: '/providers', icon: '▤', label: 'Providers' },
    { to: '/providers/new', icon: '+', label: '新建' },
  ];

  const pageTitle = (() => {
    if (location.pathname === '/') return '总览';
    if (location.pathname === '/providers') return 'Provider 列表';
    if (location.pathname === '/providers/new') return '新建 Provider';
    if (location.pathname.startsWith('/providers/') && location.pathname.endsWith('/edit')) return '编辑 Provider';
    if (location.pathname.startsWith('/providers/') && location.pathname.endsWith('/logs')) return '运行日志';
    return 'Claude Manager';
  })();

  return (
    <div style={layoutStyle}>
      {/* Sidebar */}
      <aside style={sidebarStyle}>
        <div style={sidebarHeaderStyle}>
          <div style={logoStyle}>⌘</div>
          <div style={logoTextStyle}>Claude<br />Manager</div>
        </div>

        <nav style={navStyle}>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              style={({ isActive }) => navLinkStyle(isActive)}
            >
              <span style={navIconStyle}>{item.icon}</span>
              <span>{item.label}</span>
              {item.to === '/' && discoveries.length > 0 && !showDiscovery && (
                <span style={badgeStyle}>{discoveries.length}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div style={sidebarFooterStyle}>
          <div style={versionStyle}>v0.1.0</div>
        </div>
      </aside>

      {/* Main Content */}
      <div style={mainWrapperStyle}>
        <header style={headerStyle}>
          <h1 style={headerTitleStyle}>{pageTitle}</h1>
          <div style={headerActionsStyle}>
            {discoveries.length > 0 && !showDiscovery && (
              <button style={discoveryBtnStyle} onClick={() => setShowDiscovery(true)}>
                <span style={discoveryDotStyle} />
                发现 {discoveries.length} 个配置
              </button>
            )}
          </div>
        </header>

        <main key={location.pathname} style={mainStyle} className="page-enter">
          <Routes>
            <Route path="/" element={<Overview onCheckDiscoveries={fetchDiscoveries} onOpenDiscoveryScan={() => setShowDiscovery(true)} />} />
            <Route path="/providers" element={<ProviderList />} />
            <Route path="/providers/new" element={<ProviderForm />} />
            <Route path="/providers/:id/edit" element={<ProviderForm />} />
            <Route path="/providers/:id/logs" element={<ProviderLogs />} />
          </Routes>
        </main>
      </div>

      {showDiscovery && (
        <DiscoveryModal
          discoveries={discoveries}
          onImport={handleImport}
          onDismiss={handleDismiss}
          onScan={handleScan}
          onClose={() => setShowDiscovery(false)}
        />
      )}
    </div>
  );
}

/* ─── Styles ─── */

const layoutStyle: React.CSSProperties = {
  display: 'flex',
  height: '100vh',
  background: 'var(--bg-primary)',
  color: 'var(--text-primary)',
  fontFamily: 'var(--font-body)',
};

const sidebarStyle: React.CSSProperties = {
  width: 200,
  background: 'var(--bg-secondary)',
  borderRight: '1px solid var(--border)',
  display: 'flex',
  flexDirection: 'column',
  flexShrink: 0,
};

const sidebarHeaderStyle: React.CSSProperties = {
  padding: '24px 20px',
  borderBottom: '1px solid var(--border)',
  display: 'flex',
  alignItems: 'center',
  gap: 12,
};

const logoStyle: React.CSSProperties = {
  width: 40,
  height: 40,
  borderRadius: 'var(--radius-md)',
  background: 'linear-gradient(135deg, var(--accent-amber) 0%, var(--accent-amber-dim) 100%)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontFamily: 'var(--font-mono)',
  fontSize: 20,
  fontWeight: 700,
  color: '#000',
  flexShrink: 0,
};

const logoTextStyle: React.CSSProperties = {
  fontFamily: 'var(--font-mono)',
  fontSize: 13,
  fontWeight: 700,
  lineHeight: 1.3,
  color: 'var(--text-primary)',
  letterSpacing: '-0.02em',
};

const navStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  padding: '12px 10px',
  flex: 1,
};

const navLinkStyle = (isActive: boolean): React.CSSProperties => ({
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '10px 14px',
  borderRadius: 'var(--radius-md)',
  fontSize: 14,
  fontWeight: 500,
  color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
  background: isActive ? 'var(--bg-tertiary)' : 'transparent',
  textDecoration: 'none',
  transition: 'all 0.2s ease',
  borderLeft: isActive ? '3px solid var(--accent-amber)' : '3px solid transparent',
  position: 'relative',
});

const navIconStyle: React.CSSProperties = {
  fontFamily: 'var(--font-mono)',
  fontSize: 15,
  width: 20,
  textAlign: 'center',
  flexShrink: 0,
};

const badgeStyle: React.CSSProperties = {
  marginLeft: 'auto',
  background: 'var(--accent-amber)',
  color: '#000',
  fontSize: 11,
  fontWeight: 700,
  padding: '2px 7px',
  borderRadius: 10,
  fontFamily: 'var(--font-mono)',
};

const sidebarFooterStyle: React.CSSProperties = {
  padding: '16px 20px',
  borderTop: '1px solid var(--border)',
};

const versionStyle: React.CSSProperties = {
  fontFamily: 'var(--font-mono)',
  fontSize: 11,
  color: 'var(--text-muted)',
  letterSpacing: '0.05em',
};

const mainWrapperStyle: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  minWidth: 0,
};

const headerStyle: React.CSSProperties = {
  height: 64,
  background: 'var(--bg-secondary)',
  borderBottom: '1px solid var(--border)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '0 28px',
  flexShrink: 0,
};

const headerTitleStyle: React.CSSProperties = {
  fontSize: 18,
  fontWeight: 600,
  color: 'var(--text-primary)',
  margin: 0,
  fontFamily: 'var(--font-body)',
};

const headerActionsStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 12,
};

const discoveryBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '6px 14px',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border)',
  background: 'var(--bg-tertiary)',
  color: 'var(--text-secondary)',
  fontSize: 13,
  fontWeight: 500,
  cursor: 'pointer',
  transition: 'all 0.2s',
  fontFamily: 'var(--font-body)',
};

const discoveryDotStyle: React.CSSProperties = {
  width: 8,
  height: 8,
  borderRadius: '50%',
  background: 'var(--accent-amber)',
  boxShadow: '0 0 8px var(--accent-amber)',
  animation: 'pulse-glow 2s ease-in-out infinite',
};

const mainStyle: React.CSSProperties = {
  flex: 1,
  overflow: 'auto',
  padding: 28,
};

export default App;
