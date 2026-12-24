import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { card, listOf, renderApp } from './renderApp';

// Monaco needs a real browser, so a plain text box takes its place.
vi.mock('../components/CodeEditor', () => ({
  default: ({ value, onChange, readOnly }) => (
    <textarea aria-label="Code" value={value} readOnly={readOnly} onChange={(e) => onChange(e.target.value)} />
  ),
}));

const full = (changes) => ({
  _id: '1', title: 'Binary search', language: 'cpp', code: 'int x;', tags: ['dsa'],
  aiExplanation: 'Declares x.', isFavorite: false, shareId: null, ...changes,
});

describe('signing in', () => {
  test('visitors are sent to login, then on to the page they wanted', async () => {
    const server = ({ url }) =>
      url === '/auth/login'
        ? { data: { token: 't', user: { id: 'u1', username: 'dishant' } } }
        : { data: full() };
    renderApp({ path: '/edit/1', signedIn: false, server });

    await userEvent.type(await screen.findByLabelText('Email'), 'd@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByDisplayValue('Binary search')).toBeTruthy();
  });

  test('a problem with one field is shown at that field', async () => {
    const server = () => ({ status: 409, data: { message: 'Taken', fields: { email: 'That email is already taken.' } } });
    renderApp({ path: '/register', signedIn: false, server });
    await userEvent.click(await screen.findByRole('button', { name: 'Create account' }));
    expect((await screen.findByRole('alert')).textContent).toBe('That email is already taken.');
  });

  test('an expired session goes to login instead of showing an empty list', async () => {
    renderApp({ server: () => ({ status: 401, data: { message: 'expired' } }) });
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(await screen.findByText(/session has expired/)).toBeTruthy();
    expect(screen.queryByText('Save your first snippet')).toBeNull();
  });
});

describe('dashboard', () => {
  test('a failed load says so and offers another try', async () => {
    let working = false;
    renderApp({ server: () => (working ? { data: listOf(card()) } : { status: 500, data: { message: 'Broken' } }) });
    expect(await screen.findByText('Broken')).toBeTruthy();
    working = true;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Binary search')).toBeTruthy();
  });

  test('a reply from an older server version shows a message, not a crash', async () => {
    renderApp({ server: () => ({ data: [card()] }) });
    expect(await screen.findByText(/server is being updated/)).toBeTruthy();
  });

  test('typing sends one search, not one per letter', async () => {
    const searches = [];
    renderApp({ server: ({ params }) => { if (params.q) searches.push(params.q); return { data: listOf(card()) }; } });
    await userEvent.type(await screen.findByRole('searchbox'), 'binary');
    await waitFor(() => expect(searches).toEqual(['binary']));
  });

  test('a favourite changes at once, and changes back if the server refuses', async () => {
    let refuse;
    const server = ({ method }) =>
      method === 'patch'
        ? new Promise((resolve) => { refuse = () => resolve({ status: 500, data: { message: 'Not saved' } }); })
        : { data: listOf(card()) };
    renderApp({ server });

    const cardStar = await screen.findByRole('button', { name: 'Add Binary search to favourites' });
    await userEvent.click(cardStar);
    expect(await screen.findByRole('button', { name: 'Remove Binary search from favourites' })).toBeTruthy();

    await waitFor(() => expect(refuse).toBeTruthy());
    refuse();
    expect(await screen.findByRole('button', { name: 'Add Binary search to favourites' })).toBeTruthy();
    expect(await screen.findByText('Not saved')).toBeTruthy();
  });
});

describe('editor', () => {
  test('a failed save says so and keeps the edits, even after leaving', async () => {
    const server = ({ method }) =>
      method === 'patch' ? { status: 500, data: { message: 'Could not save' } } : { data: full() };
    const { unmount } = renderApp({ path: '/edit/1', server });

    const title = await screen.findByDisplayValue('Binary search');
    await userEvent.type(title, ' v2');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Could not save')).toBeTruthy();
    await waitFor(() => expect(localStorage.getItem('snipai.draft.u1.1')).toContain('v2'));

    unmount();
    renderApp({ path: '/edit/1', server });
    expect(await screen.findByDisplayValue('Binary search v2')).toBeTruthy();
  });

  test('after saving a new snippet, the next new one starts empty', async () => {
    // The save takes longer than the draft timer, which is when they can clash.
    const server = async ({ method, url, body }) => {
      if (method === 'post') await new Promise((resolve) => { setTimeout(resolve, 390); });
      return { data: url === '/snippets' && method === 'get' ? listOf() : full(body) };
    };
    const { unmount } = renderApp({ path: '/new', server });
    await userEvent.type(await screen.findByLabelText('Title'), 'Mine');
    await userEvent.type(screen.getByLabelText('Code'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('button', { name: 'Share' })).toBeTruthy();
    await new Promise((resolve) => { setTimeout(resolve, 500); });

    unmount();
    renderApp({ path: '/new', server });
    expect((await screen.findByLabelText('Title')).value).toBe('');
  });

  test('notes about old code are marked and not saved', async () => {
    let sent;
    const server = ({ method, body }) => {
      if (method === 'patch') sent = body;
      return { data: full(body) };
    };
    renderApp({ path: '/edit/1', server });
    await userEvent.type(await screen.findByLabelText('Code'), ' int y;');
    expect(screen.getByText(/changed the code after this was written/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent.aiExplanation).toBe(''));
  });
});

test('a shared snippet opens without an account', async () => {
  const shared = { title: 'Debounce', language: 'javascript', code: 'x', tags: [], aiExplanation: '', author: 'dishant' };
  renderApp({ path: '/s/abc', signedIn: false, server: () => ({ data: shared }) });
  expect(await screen.findByRole('heading', { name: 'Debounce' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Sign in to save' })).toBeTruthy();
});
