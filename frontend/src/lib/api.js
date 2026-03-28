import axios from 'axios';
import useStore from '../store/useStore';

const api = axios.create({
  baseURL: 'http://localhost:5001/api',
});

// Request interceptor to add JWT token
api.interceptors.request.use((config) => {
  const { token, tenantId } = useStore.getState();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (tenantId) {
    config.headers['x-tenant-id'] = tenantId;
  }
  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useStore.getState().logout();
    }
    return Promise.reject(error);
  }
);

export default api;
