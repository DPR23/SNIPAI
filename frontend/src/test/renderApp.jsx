import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { AxiosError } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import App from '../App';
import AuthProvider from '../auth/AuthProvider';
import { api } from '../lib/api';
import { storeSession } from '../lib/session';

// Renders the whole app on one address, with a stand-in for the server.
// `server` receives { method, url, params, body } and returns { status, data }.
export function renderApp({ path = '/', signedIn = true, server }) {
  storeSession(signedIn ? { token: 'token', user: { id: 'u1', username: 'dishant' } } : null);

  api.defaults.adapter = async (config) => {
    const { status = 200, data } = await server({
      method: config.method,
      url: config.url,
      params: config.params,
      body: config.data && JSON.parse(config.data),
    });
    const response = { status, data, headers: {}, config };
    if (status >= 400) throw new AxiosError('Request failed', undefined, config, {}, response);
    return response;
  };

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider><App /></AuthProvider>
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  );
}

export const card = (changes) => ({
  _id: '1', title: 'Binary search', language: 'cpp', tags: ['dsa'], isFavorite: false,
  isShared: false, updatedAt: new Date().toISOString(), preview: 'int x;', ...changes,
});

export const listOf = (...items) => ({ items, total: items.length, page: 1, totalPages: 1, mode: 'keyword' });
