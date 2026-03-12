import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../context/AuthContext';
import ProtectedRoute from './ProtectedRoute';

// Mock endpoints to avoid real axios initialization issues
vi.mock('../../services/endpoints', () => ({
  authApi: {
    login: vi.fn(),
    logout: vi.fn(),
  },
}));

// Helper to set up auth state in sessionStorage
function setAuth(role: 'Admin' | 'Cashier') {
  sessionStorage.setItem(
    'auth',
    JSON.stringify({ accessToken: 'test-token', fullName: 'Test', role }),
  );
}

function renderProtected(adminOnly = false) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route path="/login" element={<div data-testid="login-page">Login</div>} />
          <Route path="/" element={<div data-testid="home-page">Home</div>} />
          <Route
            path="/protected"
            element={
              <ProtectedRoute adminOnly={adminOnly}>
                <div data-testid="protected-content">Protected Content</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('redirects to /login when not authenticated', () => {
    renderProtected();
    expect(screen.getByTestId('login-page')).toBeInTheDocument();
    expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
  });

  it('renders children when authenticated', () => {
    setAuth('Cashier');
    renderProtected();
    expect(screen.getByTestId('protected-content')).toBeInTheDocument();
  });

  it('renders children when admin user accesses adminOnly route', () => {
    setAuth('Admin');
    renderProtected(true);
    expect(screen.getByTestId('protected-content')).toBeInTheDocument();
  });

  it('redirects cashier from adminOnly route', () => {
    setAuth('Cashier');
    renderProtected(true);
    expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
    expect(screen.getByTestId('home-page')).toBeInTheDocument();
  });
});
