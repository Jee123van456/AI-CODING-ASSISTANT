import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 120000,
  headers: { 'Content-Type': 'application/json' },
});
const refreshClient = axios.create({
  baseURL: api.defaults.baseURL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor - add auth token
api.interceptors.request.use((config) => {
  const authStorage = localStorage.getItem('auth-storage');
  if (authStorage) {
    try {
      const { state } = JSON.parse(authStorage);
      if (state.accessToken) {
        config.headers.Authorization = `Bearer ${state.accessToken}`;
      }
    } catch (e) { /* ignore */ }
  }
  return config;
});

// Response interceptor - handle 401 & token refresh
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  });
  failedQueue = [];
};

const clearClientAuth = () => {
  try {
    localStorage.removeItem('auth-storage');
  } catch (e) { /* ignore */ }
  delete api.defaults.headers.common.Authorization;
};

const redirectToLogin = () => {
  if (typeof window === 'undefined') return;
  if (window.location.pathname !== '/login') {
    window.location.assign('/login');
  }
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isRefreshRequest = originalRequest?.url?.includes('/auth/refresh');

    if (!originalRequest) {
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retry && !isRefreshRequest) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(token => {
          if (!token) return Promise.reject(error);
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      const authStorage = localStorage.getItem('auth-storage');
      if (!authStorage) {
        clearClientAuth();
        redirectToLogin();
        return Promise.reject(error);
      }

      let state;
      try {
        state = JSON.parse(authStorage)?.state;
      } catch (e) {
        clearClientAuth();
        redirectToLogin();
        return Promise.reject(error);
      }
      if (!state?.refreshToken) {
        clearClientAuth();
        redirectToLogin();
        return Promise.reject(error);
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { data } = await refreshClient.post('/auth/refresh', { refreshToken: state.refreshToken });
        const newToken = data.accessToken;
        
        // Update storage
        const parsed = JSON.parse(authStorage);
        parsed.state.accessToken = newToken;
        parsed.state.refreshToken = data.refreshToken;
        localStorage.setItem('auth-storage', JSON.stringify(parsed));

        api.defaults.headers.common.Authorization = `Bearer ${newToken}`;
        processQueue(null, newToken);

        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        clearClientAuth();
        redirectToLogin();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;
