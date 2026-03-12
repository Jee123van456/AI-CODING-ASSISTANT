import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Code2,
  LayoutDashboard,
  FolderKanban,
  MessageSquare,
  Settings,
  LogOut,
  Shield,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  User,
  Sparkles,
  Gauge,
} from 'lucide-react';
import { useAuthStore, useAppStore } from '../store';

const navItems = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
  { icon: FolderKanban, label: 'Projects', path: '/dashboard?tab=projects' },
  { icon: MessageSquare, label: 'Chat History', path: '/dashboard?tab=history' },
  { icon: Settings, label: 'Settings', path: '/settings' },
];

export default function AppLayout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme, sidebarCollapsed, toggleSidebar, density, setDensity } = useAppStore();

  const currentTab = new URLSearchParams(location.search).get('tab');

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isActive = (path) => {
    if (path.startsWith('/dashboard?tab=')) {
      const tab = path.split('tab=')[1];
      return location.pathname === '/dashboard' && currentTab === tab;
    }

    if (path === '/dashboard') {
      return location.pathname === '/dashboard' && !currentTab;
    }

    return location.pathname === path;
  };

  return (
    <div className="relative flex h-screen overflow-hidden bg-background">
      <div className="pointer-events-none absolute left-[10%] top-[-9rem] h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
      <div className="pointer-events-none absolute bottom-[-8rem] right-[-5rem] h-80 w-80 rounded-full bg-accent/20 blur-3xl" />

      <motion.aside
        animate={{ width: sidebarCollapsed ? 84 : 292 }}
        transition={{ duration: 0.24, ease: 'easeInOut' }}
        className="relative z-10 flex h-full flex-shrink-0 flex-col border-r border-border/80 bg-card/80 backdrop-blur-2xl"
      >
        <div className="flex h-[74px] items-center gap-3 border-b border-border/80 px-4">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 glow-primary">
            <Code2 className="h-5 w-5 text-primary" />
          </div>

          <AnimatePresence>
            {!sidebarCollapsed && (
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                className="overflow-hidden"
              >
                <p className="font-display text-lg font-bold leading-none text-foreground">CodeAI Studio</p>
                <p className="mt-1 text-xs text-muted-foreground">Build faster with smarter tools</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {!sidebarCollapsed && (
            <div className="rounded-2xl border border-primary/20 bg-primary/10 p-3">
              <div className="mb-2 flex items-center gap-2 text-primary">
                <Sparkles className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">Workspace</span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Keep your projects clean, reuse AI responses, and tune the interface from settings.
              </p>
            </div>
          )}

          <nav className="space-y-1.5">
            {navItems.map(({ icon: Icon, label, path }) => (
              <Link
                key={path}
                to={path}
                className={`sidebar-item ${isActive(path) ? 'active' : ''}`}
                title={sidebarCollapsed ? label : ''}
              >
                <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-secondary/80">
                  <Icon className="h-4 w-4" />
                </span>
                <AnimatePresence>
                  {!sidebarCollapsed && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="whitespace-nowrap"
                    >
                      {label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </Link>
            ))}

            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className={`sidebar-item ${isActive('/admin') ? 'active' : ''}`}
                title={sidebarCollapsed ? 'Admin Panel' : ''}
              >
                <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-amber-400/15">
                  <Shield className="h-4 w-4 text-amber-400" />
                </span>
                <AnimatePresence>
                  {!sidebarCollapsed && (
                    <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                      Admin Panel
                    </motion.span>
                  )}
                </AnimatePresence>
              </Link>
            )}
          </nav>
        </div>

        <div className="space-y-2 border-t border-border/80 p-3">
          <button
            onClick={toggleTheme}
            className="sidebar-item w-full"
            title={sidebarCollapsed ? 'Toggle theme' : ''}
          >
            <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-secondary/80">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </span>
            {!sidebarCollapsed && <span>{theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}</span>}
          </button>

          {!sidebarCollapsed && (
            <div className="rounded-xl border border-border bg-secondary/40 p-2">
              <div className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Gauge className="h-3.5 w-3.5" />
                Density
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setDensity('comfortable')}
                  className={`rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                    density === 'comfortable'
                      ? 'bg-primary/20 text-primary border border-primary/30'
                      : 'text-muted-foreground hover:bg-secondary'
                  }`}
                >
                  Comfortable
                </button>
                <button
                  type="button"
                  onClick={() => setDensity('compact')}
                  className={`rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                    density === 'compact'
                      ? 'bg-primary/20 text-primary border border-primary/30'
                      : 'text-muted-foreground hover:bg-secondary'
                  }`}
                >
                  Compact
                </button>
              </div>
            </div>
          )}

          <Link to="/settings" className="sidebar-item" title={sidebarCollapsed ? 'Profile' : ''}>
            <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary/80">
              {user?.avatar_url ? (
                <img src={user.avatar_url} alt={user.name} className="h-full w-full object-cover" />
              ) : (
                <User className="h-4 w-4" />
              )}
            </span>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm text-foreground">{user?.name}</p>
                <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
              </div>
            )}
          </Link>

          <button
            onClick={handleLogout}
            className="sidebar-item w-full text-red-300 hover:bg-red-500/10 hover:text-red-200"
            title={sidebarCollapsed ? 'Logout' : ''}
          >
            <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-red-500/10">
              <LogOut className="h-4 w-4" />
            </span>
            {!sidebarCollapsed && <span>Sign out</span>}
          </button>
        </div>

        <button
          onClick={toggleSidebar}
          className="absolute right-[-13px] top-6 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition hover:text-foreground"
        >
          {sidebarCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
        </button>
      </motion.aside>

      <main className={`relative flex-1 overflow-hidden ${density === 'compact' ? 'text-[0.95rem]' : ''}`}>
        {children}
      </main>
    </div>
  );
}
