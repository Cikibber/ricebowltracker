import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from './LoginPage';

const auth = {
  user: null as { uid: string } | null,
  isAdmin: false,
  loading: false,
  login: vi.fn(),
  logout: vi.fn(),
};
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => auth }));

function renderAt(url: string, state?: unknown) {
  return render(
    <MemoryRouter initialEntries={[state ? { pathname: url, state } : url]}>
      <Routes>
        <Route path="/admin/login" element={<LoginPage />} />
        <Route path="/admin" element={<p>Admin home</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function submit(email = 'owner@test.id', pw = 'secret123') {
  await userEvent.type(screen.getByLabelText(/Email/), email);
  await userEvent.type(screen.getByLabelText(/Password/), pw);
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = null;
  auth.isAdmin = false;
  auth.logout.mockResolvedValue(undefined);
});

describe('LoginPage', () => {
  it('navigates to /admin after a successful login', async () => {
    auth.login.mockResolvedValue(undefined);
    renderAt('/admin/login');
    await submit();
    expect(auth.login).toHaveBeenCalledWith('owner@test.id', 'secret123');
    expect(await screen.findByText('Admin home')).toBeInTheDocument();
  });

  it('shows a friendly message on a wrong password', async () => {
    auth.login.mockRejectedValue(Object.assign(new Error('x'), { code: 'auth/invalid-credential' }));
    renderAt('/admin/login');
    await submit();
    expect(await screen.findByText('Wrong email or password.')).toBeInTheDocument();
    expect(screen.queryByText('Admin home')).not.toBeInTheDocument();
  });

  it('shows a cool-down message after too many attempts', async () => {
    auth.login.mockRejectedValue(Object.assign(new Error('x'), { code: 'auth/too-many-requests' }));
    renderAt('/admin/login');
    await submit();
    expect(await screen.findByText(/Too many attempts/)).toBeInTheDocument();
  });

  it('explains a denied account and signs it out', async () => {
    auth.user = { uid: 'u1' };
    renderAt('/admin/login', { denied: true });
    expect(screen.getByText('This account is not an admin')).toBeInTheDocument();
    await waitFor(() => expect(auth.logout).toHaveBeenCalled());
  });

  it('ignores a crafted ?denied=1 link', () => {
    auth.user = { uid: 'u1' };
    renderAt('/admin/login?denied=1');
    expect(auth.logout).not.toHaveBeenCalled();
  });
});
