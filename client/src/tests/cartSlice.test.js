import { describe, test, expect, beforeEach } from 'vitest';
import cartReducer, {
  addItem,
  removeItem,
  updateQuantity,
  clearCart,
  setCart,
} from '../features/cart/cartSlice';

describe('Unit Tests: cartSlice Redux Reducer', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('UT-C01: addItem adds a new item and recalculates totalQuantity & totalAmount', () => {
    const initial = { items: [], totalQuantity: 0, totalAmount: 0 };
    const state = cartReducer(
      initial,
      addItem({ id: 101, title: 'LUXEL Oversized Hoodie', price: 4500, quantity: 2 })
    );

    expect(state.items).toHaveLength(1);
    expect(state.totalQuantity).toBe(2);
    expect(state.totalAmount).toBe(9000);
    expect(JSON.parse(localStorage.getItem('cart'))).toHaveLength(1);
  });

  test('UT-C02: addItem increments quantity when same variant already exists', () => {
    const existing = {
      items: [{ id: 101, title: 'LUXEL Hoodie', price: 4500, quantity: 1 }],
      totalQuantity: 1,
      totalAmount: 4500,
    };
    const state = cartReducer(existing, addItem({ id: 101, title: 'LUXEL Hoodie', price: 4500, quantity: 2 }));

    expect(state.items).toHaveLength(1);
    expect(state.items[0].quantity).toBe(3);
    expect(state.totalQuantity).toBe(3);
    expect(state.totalAmount).toBe(13500);
  });

  test('UT-C03: updateQuantity removes item when quantity <= 0 and recalculates totals', () => {
    const existing = {
      items: [
        { id: 101, title: 'Hoodie', price: 4500, quantity: 2 },
        { id: 102, title: 'Sneakers', price: 8000, quantity: 1 },
      ],
      totalQuantity: 3,
      totalAmount: 17000,
    };

    const updated = cartReducer(existing, updateQuantity({ id: 101, quantity: 0 }));
    expect(updated.items).toHaveLength(1);
    expect(updated.totalQuantity).toBe(1);
    expect(updated.totalAmount).toBe(8000);

    const cleared = cartReducer(updated, clearCart());
    expect(cleared.items).toHaveLength(0);
    expect(cleared.totalAmount).toBe(0);
    expect(localStorage.getItem('cart')).toBeNull();
  });

  test('UT-C04: setCart normalizes server cart payload into client state', () => {
    const initial = { items: [], totalQuantity: 0, totalAmount: 0 };
    const state = cartReducer(
      initial,
      setCart([
        {
          variant_id: 55,
          cart_item_id: 12,
          title: 'Classic Polo',
          line_total: '5000.00',
          quantity: 2,
          primary_image: '/img/polo.jpg',
          size: 'L',
          color: 'Black',
          brand_name: 'LUXEL',
          slug: 'classic-polo',
          stock_quantity: 10,
        },
      ])
    );

    expect(state.items[0]).toMatchObject({ id: 55, price: 2500, quantity: 2, size: 'L' });
    expect(state.totalAmount).toBe(5000);
  });

  test('UT-C05: removeItem removes matching item by id', () => {
    const existing = {
      items: [{ id: 101, title: 'Hoodie', price: 4500, quantity: 1 }],
      totalQuantity: 1,
      totalAmount: 4500,
    };
    const state = cartReducer(existing, removeItem(101));
    expect(state.items).toHaveLength(0);
    expect(state.totalQuantity).toBe(0);
  });
});
