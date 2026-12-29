import React from 'react';
import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import Header from '../components/layout/Header';
import authReducer from '../features/auth/authSlice';
import cartReducer from '../features/cart/cartSlice';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

const renderHeader = (preloadedState) => {
  const store = configureStore({
    reducer: { auth: authReducer, cart: cartReducer },
    preloadedState,
  });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <Header />
      </MemoryRouter>
    </Provider>
  );
};

describe('Component Tests (RTL): Header', () => {
  test('UT-R01: renders LUXEL branding, navigation links, and Sign In / Join when unauthenticated', () => {
    renderHeader({
      auth: { user: null, token: null, isAuthenticated: false, loading: false },
      cart: { items: [], totalQuantity: 0, totalAmount: 0 },
    });

    expect(screen.getByText('LUXEL')).toBeInTheDocument();
    expect(screen.getByText('FASHIONWARE')).toBeInTheDocument();
    expect(screen.getByText('Sign In')).toBeInTheDocument();
    expect(screen.getByText('Join')).toBeInTheDocument();
  });

  test('UT-R02: displays cart badge count and authenticated user name', () => {
    renderHeader({
      auth: {
        user: { first_name: 'Ali', email: 'ali@luxel.com', role: 'customer' },
        token: 'jwt',
        isAuthenticated: true,
        loading: false,
      },
      cart: { items: [{ id: 1, quantity: 3, price: 2000 }], totalQuantity: 3, totalAmount: 6000 },
    });

    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('Ali')).toBeInTheDocument();
    expect(screen.queryByText('Sign In')).not.toBeInTheDocument();
  });

  test('UT-R03: submits search query and navigates to /products?search=...', () => {
    renderHeader({
      auth: { user: null, token: null, isAuthenticated: false, loading: false },
      cart: { items: [], totalQuantity: 0, totalAmount: 0 },
    });

    const input = screen.getByPlaceholderText(/search apparel, fashion, shoes/i);
    fireEvent.change(input, { target: { value: 'Hoodie' } });
    fireEvent.submit(input.closest('form'));

    expect(mockNavigate).toHaveBeenCalledWith('/products?search=Hoodie');
  });
});
