import axios from 'axios';

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE_URL = configuredApiBaseUrl || (import.meta.env.DEV ? 'http://localhost:5264/api' : undefined);

if (!API_BASE_URL) {
  throw new Error('VITE_API_BASE_URL must be configured when building the production frontend.');
}

if (!import.meta.env.DEV && new URL(API_BASE_URL).protocol !== 'https:') {
  throw new Error('The production API URL must use HTTPS.');
}

const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 || error.response?.status === 403) {
      // AI tutor endpoints handle 401/403 with their own UI messages.
      // Other endpoints redirect to login.
      const isAiEndpoint = error.config?.url?.includes('/IslamicAi');
      if (!isAiEndpoint) {
        localStorage.removeItem('token');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
