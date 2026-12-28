
import axios from 'axios';

const isRenderHost =
  typeof window !== 'undefined' &&
  window.location.hostname.endsWith('onrender.com');

const configuredBase = import.meta.env.VITE_API_BASE_URL;
const API_BASE_URL =
  configuredBase && !(isRenderHost && configuredBase.trim() === '/api')
    ? configuredBase.trim()
    : isRenderHost
    ? 'https://digital-marketplace-updated29.onrender.com/api/v1'
    : '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('smartcart_token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('smartcart_token');
      localStorage.removeItem('smartcart_user');

      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default api;
