import { describe, test, expect, beforeEach } from 'vitest';
import authReducer, { loginSuccess, logout } from '../features/auth/authSlice';

describe('Unit Tests: authSlice Redux Reducer', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('UT-C06: loginSuccess stores user, JWT token, and sets isAuthenticated=true', () => {
    const initial = { user: null, token: null, isAuthenticated: false, loading: false };
    const state = authReducer(
      initial,
      loginSuccess({
        user: { id: 40, email: 'ali@luxel.com', role: 'customer' },
        token: 'jwt-token-xyz',
      })
    );

    expect(state.isAuthenticated).toBe(true);
    expect(state.user.email).toBe('ali@luxel.com');
    expect(state.token).toBe('jwt-token-xyz');
    expect(localStorage.getItem('token')).toBe('jwt-token-xyz');
  });

  test('UT-C07: logout clears user state and removes token from localStorage', () => {
    localStorage.setItem('token', 'jwt-token-xyz');
    const loggedIn = {
      user: { id: 40, email: 'ali@luxel.com', role: 'customer' },
      token: 'jwt-token-xyz',
      isAuthenticated: true,
      loading: false,
    };

    const state = authReducer(loggedIn, logout());
    expect(state.isAuthenticated).toBe(false);
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(localStorage.getItem('token')).toBeNull();
  });
});
