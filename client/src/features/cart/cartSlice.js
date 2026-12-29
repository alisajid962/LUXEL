import { createSlice } from '@reduxjs/toolkit';

const recalculate = (items) => ({
  totalQuantity: items.reduce((sum, i) => sum + i.quantity, 0),
  totalAmount: items.reduce((sum, i) => sum + i.quantity * i.price, 0),
});

const initialState = {
  items: JSON.parse(localStorage.getItem('cart') || '[]'),
  totalQuantity: 0,
  totalAmount: 0,
  ...recalculate(JSON.parse(localStorage.getItem('cart') || '[]')),
};

const persist = (items) => localStorage.setItem('cart', JSON.stringify(items));

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    // addItem — used from ProductDetail when adding via API or locally
    addItem: (state, action) => {
      const item = action.payload;
      const existing = state.items.find((i) => i.id === item.id);
      if (existing) {
        existing.quantity += item.quantity || 1;
      } else {
        state.items.push({ ...item, quantity: item.quantity || 1 });
      }
      Object.assign(state, recalculate(state.items));
      persist(state.items);
    },
    // Legacy alias
    addToCart: (state, action) => {
      const item = action.payload;
      const existing = state.items.find((i) => i.id === item.id || i.variantId === item.variantId);
      if (existing) {
        existing.quantity += item.quantity || 1;
      } else {
        state.items.push({ ...item, quantity: item.quantity || 1 });
      }
      Object.assign(state, recalculate(state.items));
      persist(state.items);
    },
    removeItem: (state, action) => {
      state.items = state.items.filter((i) => i.id !== action.payload);
      Object.assign(state, recalculate(state.items));
      persist(state.items);
    },
    removeFromCart: (state, action) => {
      state.items = state.items.filter((i) => i.id !== action.payload && i.variantId !== action.payload);
      Object.assign(state, recalculate(state.items));
      persist(state.items);
    },
    updateQuantity: (state, action) => {
      const { id, quantity } = action.payload;
      const item = state.items.find((i) => i.id === id);
      if (item) {
        if (quantity <= 0) {
          state.items = state.items.filter((i) => i.id !== id);
        } else {
          item.quantity = quantity;
        }
      }
      Object.assign(state, recalculate(state.items));
      persist(state.items);
    },
    clearCart: (state) => {
      state.items = [];
      state.totalQuantity = 0;
      state.totalAmount = 0;
      localStorage.removeItem('cart');
    },
    // Sync with server cart response
    setCart: (state, action) => {
      const serverItems = action.payload.map((i) => ({
        id: i.variant_id,
        cartItemId: i.cart_item_id,
        title: i.title,
        price: parseFloat(i.line_total) / i.quantity,
        quantity: i.quantity,
        image: i.primary_image,
        size: i.size,
        color: i.color,
        brand: i.brand_name,
        slug: i.slug,
        stockQuantity: i.stock_quantity,
      }));
      state.items = serverItems;
      Object.assign(state, recalculate(serverItems));
      persist(serverItems);
    },
  },
});

export const { addItem, addToCart, removeItem, removeFromCart, updateQuantity, clearCart, setCart } = cartSlice.actions;
export default cartSlice.reducer;
