import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { mockFetch, owner, student } from './test/fetchMock';

afterEach(() => vi.unstubAllGlobals());

const dashboard = {
  date: '2026-12-19',
  subjects: [
    { id: 's1', code: 'switching', title: 'Switching' },
    { id: 's2', code: 'databases', title: 'Databases' },
  ],
  tasks: [
    {
      id: 't1',
      kind: 'study',
      title: 'مفهوم الـPacket Switching',
      minutes: 25,
      dueOn: '2026-12-19',
      done: false,
      subject: 'Switching',
    },
    {
      id: 't2',
      kind: 'review',
      title: 'مراجعة متأخرة',
      minutes: 10,
      dueOn: '2026-12-18',
      done: true,
      subject: 'Databases',
    },
  ],
};

describe('App', () => {
  it('shows sign-in when there is no session, and a friendly error on wrong credentials', async () => {
    document.cookie = 'ascend_csrf=t; path=/';
    mockFetch({
      'GET /api/auth/me': () => ({ status: 401, body: { error: 'not_signed_in' } }),
      'POST /api/auth/login': () => ({ status: 401, body: { error: 'invalid_credentials' } }),
    });
    render(<App />);
    const submit = await screen.findByRole('button', { name: 'دخول' });
    expect(submit).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: /طالب/ }));
    expect(screen.getByLabelText('البريد الإلكتروني')).toHaveValue('student@ascend.demo');
    await userEvent.type(screen.getByLabelText('كلمة المرور'), 'wrong');
    await userEvent.click(submit);
    expect(await screen.findByRole('alert')).toHaveTextContent('البريد أو كلمة المرور مش صح');
  });

  it('signs a student in and shows today with no owner tab', async () => {
    document.cookie = 'ascend_csrf=t; path=/';
    let signedIn = false;
    mockFetch({
      'GET /api/auth/me': () => (signedIn ? { status: 200, body: { user: student } } : { status: 401 }),
      'POST /api/auth/login': () => {
        signedIn = true;
        return { status: 200, body: { user: student } };
      },
      'GET /api/me/dashboard': () => ({ status: 200, body: dashboard }),
    });
    render(<App />);
    await userEvent.type(await screen.findByLabelText('البريد الإلكتروني'), 'student@ascend.demo');
    await userEvent.type(screen.getByLabelText('كلمة المرور'), 'pw');
    await userEvent.click(screen.getByRole('button', { name: 'دخول' }));

    expect(await screen.findByText('مفهوم الـPacket Switching')).toBeInTheDocument();
    expect(screen.getByText('1 من 2 خلصت')).toBeInTheDocument();
    expect(screen.getByText('متأخرة')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'الأعضاء' })).not.toBeInTheDocument();
  });

  it('gives the owner a members tab', async () => {
    mockFetch({
      'GET /api/auth/me': () => ({ status: 200, body: { user: owner } }),
      'GET /api/me/dashboard': () => ({ status: 200, body: { ...dashboard, tasks: [] } }),
      'GET /api/owner/members': () => ({
        status: 200,
        body: { members: [owner, student].map(({ tenant: _t, ...m }) => m) },
      }),
    });
    render(<App />);
    expect(await screen.findByText(/مفيش مهام النهارده/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'الأعضاء' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'أعضاء المنصة' })).toBeInTheDocument());
    expect(await screen.findByText('student@ascend.demo')).toBeInTheDocument();
  });

  it('offers a retry when the dashboard fails', async () => {
    let fail = true;
    mockFetch({
      'GET /api/auth/me': () => ({ status: 200, body: { user: student } }),
      'GET /api/me/dashboard': () => (fail ? { status: 500, body: {} } : { status: 200, body: dashboard }),
    });
    render(<App />);
    const retry = await screen.findByRole('button', { name: 'حاول تاني' });
    fail = false;
    await userEvent.click(retry);
    expect(await screen.findByText('مفهوم الـPacket Switching')).toBeInTheDocument();
  });
});
