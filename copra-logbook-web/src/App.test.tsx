import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from './App';

// Mock endpoints to prevent real axios
vi.mock('./services/endpoints', () => ({
  authApi: { login: vi.fn(), logout: vi.fn(), refresh: vi.fn() },
}));

// Mock all pages to avoid heavy antd rendering
vi.mock('./pages/Login/LoginPage', () => ({
  default: () => <div data-testid="login-page">Login Page</div>,
}));
vi.mock('./pages/Dashboard/DashboardPage', () => ({
  default: () => <div data-testid="dashboard-page">Dashboard</div>,
}));
vi.mock('./pages/Sellers/SellersPage', () => ({
  default: () => <div data-testid="sellers-page">Sellers</div>,
}));
vi.mock('./pages/Transactions/TransactionsPage', () => ({
  default: () => <div data-testid="transactions-page">Transactions</div>,
}));
vi.mock('./pages/Credits/CreditsPage', () => ({
  default: () => <div data-testid="credits-page">Credits</div>,
}));
vi.mock('./pages/PriceHistory/PriceHistoryPage', () => ({
  default: () => <div data-testid="pricehistory-page">Price History</div>,
}));
vi.mock('./pages/Inventory/InventoryPage', () => ({
  default: () => <div data-testid="inventory-page">Inventory</div>,
}));
vi.mock('./pages/Users/UsersPage', () => ({
  default: () => <div data-testid="users-page">Users</div>,
}));
vi.mock('./pages/Reports/ReportsPage', () => ({
  default: () => <div data-testid="reports-page">Reports</div>,
}));

describe('App routing', () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.pushState({}, '', '/login');
  });

  it('renders login page at /login', () => {
    render(<App />);
    expect(screen.getByTestId('login-page')).toBeInTheDocument();
  });

  it('redirects unauthenticated user to login', () => {
    window.history.pushState({}, '', '/sellers');
    render(<App />);
    expect(screen.getByTestId('login-page')).toBeInTheDocument();
  });

  it('renders protected pages when authenticated', () => {
    sessionStorage.setItem(
      'auth',
      JSON.stringify({ accessToken: 'tok', fullName: 'Admin', role: 'Admin' }),
    );
    window.history.pushState({}, '', '/');
    render(<App />);
    expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
  });
});
