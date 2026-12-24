import axios from 'axios';
import { toast } from 'sonner';

export const API_URL = import.meta.env.VITE_API_URL;
export const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 90_000 });

let token = null;
let onExpired = () => {};

// AuthProvider calls these, so that this file doesn't need to know about React.
export const setToken = (value) => { token = value; };
export const getToken = () => token;
export const setExpiredHandler = (handler) => { onExpired = handler; };
export const reportExpired = () => onExpired();

const SLOW_AFTER_MS = 4000;
let waiting = 0;
let slowTimer;

function startWaiting() {
  waiting += 1;
  if (waiting === 1) {
    // Free hosting puts the server to sleep. Say so instead of looking frozen.
    slowTimer = setTimeout(() => {
      toast.loading('Waking up the server. This can take up to a minute.', { id: 'slow' });
    }, SLOW_AFTER_MS);
  }
}

function stopWaiting() {
  waiting -= 1;
  if (waiting === 0) {
    clearTimeout(slowTimer);
    toast.dismiss('slow');
  }
}

api.interceptors.request.use((config) => {
  startWaiting();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => {
    stopWaiting();
    return response;
  },
  (error) => {
    stopWaiting();
    if (error.response?.status === 401 && token) reportExpired();
    return Promise.reject(error);
  },
);

export class VersionMismatchError extends Error {}

export function errorMessage(error) {
  if (error instanceof VersionMismatchError) {
    return 'The server is being updated. Please try again in a few minutes.';
  }
  if (error.response?.data?.message) return error.response.data.message;
  if (error.isAxiosError && !error.response) {
    return 'Could not reach the server. Check your connection and try again.';
  }
  return 'Something went wrong. Please try again.';
}
