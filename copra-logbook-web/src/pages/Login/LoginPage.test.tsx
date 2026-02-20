import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/test-utils';
import LoginPage from './LoginPage';

describe('LoginPage', () => {
  it('renders the login form', () => {
    renderWithProviders(<LoginPage />, { initialRoute: '/login' });

    expect(screen.getByText('Copra Logbook')).toBeInTheDocument();
    expect(screen.getByText('Buy-and-Sell Digital Logbook System')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Username')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Password')).toBeInTheDocument();
  });

  it('renders the Sign In button', () => {
    renderWithProviders(<LoginPage />, { initialRoute: '/login' });

    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('password input has type password', () => {
    renderWithProviders(<LoginPage />, { initialRoute: '/login' });

    const passwordInput = screen.getByPlaceholderText('Password');
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('renders the coconut emoji logo', () => {
    renderWithProviders(<LoginPage />, { initialRoute: '/login' });

    expect(screen.getByText('🥥')).toBeInTheDocument();
  });
});
