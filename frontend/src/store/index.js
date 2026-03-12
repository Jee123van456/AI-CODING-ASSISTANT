import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '../services/api';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isLoading: false,
      isAuthenticated: false,

      setTokens: (accessToken, refreshToken) => {
        set({ accessToken, refreshToken, isAuthenticated: !!accessToken });
        if (accessToken) {
          api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
        }
      },

      setUser: (user) => set({ user }),

      login: async (email, password) => {
        set({ isLoading: true });
        try {
          const { data } = await api.post('/auth/login', { email, password });
          const { user, accessToken, refreshToken } = data;
          set({ user, accessToken, refreshToken, isAuthenticated: true, isLoading: false });
          api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
          return { success: true };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.error || 'Login failed' };
        }
      },

      signup: async (name, email, password) => {
        set({ isLoading: true });
        try {
          const { data } = await api.post('/auth/signup', { name, email, password });
          const { user, accessToken, refreshToken } = data;
          set({ user, accessToken, refreshToken, isAuthenticated: true, isLoading: false });
          api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
          return { success: true };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.error || 'Signup failed' };
        }
      },

      logout: async () => {
        try {
          await api.post('/auth/logout', { refreshToken: get().refreshToken });
        } catch (e) { /* ignore */ }
        delete api.defaults.headers.common['Authorization'];
        set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
      },

      refreshAccessToken: async () => {
        const { refreshToken } = get();
        if (!refreshToken) return false;
        try {
          const { data } = await api.post('/auth/refresh', { refreshToken });
          set({ accessToken: data.accessToken, refreshToken: data.refreshToken });
          api.defaults.headers.common['Authorization'] = `Bearer ${data.accessToken}`;
          return true;
        } catch (e) {
          get().logout();
          return false;
        }
      },

      fetchMe: async () => {
        try {
          const { data } = await api.get('/auth/me');
          set({ user: data });
        } catch (e) { /* ignore */ }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

// App store for UI state
const canUseDOM = typeof window !== 'undefined';

const applyThemeClass = (theme) => {
  if (!canUseDOM) return;
  document.documentElement.classList.toggle('light', theme === 'light');
};

const getInitialTheme = () => {
  if (!canUseDOM) return 'dark';

  const saved = window.localStorage.getItem('ui-theme');
  if (saved === 'dark' || saved === 'light') return saved;

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const getInitialDensity = () => {
  if (!canUseDOM) return 'comfortable';

  const saved = window.localStorage.getItem('ui-density');
  return saved === 'compact' ? 'compact' : 'comfortable';
};

const initialTheme = getInitialTheme();
applyThemeClass(initialTheme);

export const useAppStore = create((set, get) => ({
  theme: initialTheme,
  density: getInitialDensity(),
  sidebarCollapsed: false,

  setTheme: (theme) => {
    applyThemeClass(theme);
    if (canUseDOM) window.localStorage.setItem('ui-theme', theme);
    set({ theme });
  },

  toggleTheme: () => {
    const nextTheme = get().theme === 'dark' ? 'light' : 'dark';
    get().setTheme(nextTheme);
  },

  setDensity: (density) => {
    if (canUseDOM) window.localStorage.setItem('ui-density', density);
    set({ density });
  },

  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
}));
