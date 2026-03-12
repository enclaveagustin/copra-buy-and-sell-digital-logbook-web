import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from './AuthContext';

// Mock the endpoints module
vi.mock('../services/endpoints', () => ({
  authApi: {
    login: vi.fn(),
    logout: vi.fn(),
  },
}));

import { authApi } from '../services/endpoints';

const wrapper = ({ children }: { children: ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
);

describe('AuthContext', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('starts with null user when no sessionStorage', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.isAdmin).toBe(false);
  });

  it('hydrates user from sessionStorage', () => {
    sessionStorage.setItem(
      'auth',
      JSON.stringify({ accessToken: 'tok', fullName: 'Admin', role: 'Admin' }),
    );

    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.user).not.toBeNull();
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.isAdmin).toBe(true);
    expect(result.current.user?.fullName).toBe('Admin');
  });

  it('login stores user and updates state', async () => {
    const mockLogin = vi.mocked(authApi.login);
    mockLogin.mockResolvedValueOnce({
      data: { accessToken: 'token123', fullName: 'Test User', role: 'Cashier' as const },
    } as ReturnType<typeof authApi.login> extends Promise<infer R> ? R : never);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.login({ username: 'test', password: 'pass' });
    });

    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user?.fullName).toBe('Test User');
    expect(result.current.isAdmin).toBe(false);
    expect(sessionStorage.getItem('auth')).toBeTruthy();
  });

  it('logout clears user state', async () => {
    sessionStorage.setItem(
      'auth',
      JSON.stringify({ accessToken: 'tok', fullName: 'Admin', role: 'Admin' }),
    );
    const mockLogout = vi.mocked(authApi.logout);
    mockLogout.mockResolvedValueOnce({} as Awaited<ReturnType<typeof authApi.logout>>);

    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.isAuthenticated).toBe(true);

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(sessionStorage.getItem('auth')).toBeNull();
  });

  it('throws when useAuth is used outside AuthProvider', () => {
    // Suppress console.error for this test
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    
    expect(() => {
      renderHook(() => useAuth());
    }).toThrow('useAuth must be used within AuthProvider');

    spy.mockRestore();
  });

  it('isAdmin is true only for Admin role', () => {
    sessionStorage.setItem(
      'auth',
      JSON.stringify({ accessToken: 'tok', fullName: 'Cashier', role: 'Cashier' }),
    );

    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.isAdmin).toBe(false);
    expect(result.current.isAuthenticated).toBe(true);
  });
});
