import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import cartService from '../services/cart.service';
import { useAuth } from '../hooks/useAuth';

/**
 * CartContext holds the cart view ({ items, subtotal, count }) and mutation
 * actions. Every mutation replaces state with the server's authoritative
 * response, so the header badge updates instantly. Refetches whenever the
 * authenticated user changes (covers login-merge and logout).
 */
export const CartContext = createContext(null);

const EMPTY_CART = { items: [], subtotal: 0, count: 0 };

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const [cart, setCart] = useState(EMPTY_CART);
  const [loading, setLoading] = useState(false);

  const refreshCart = useCallback(async () => {
    setLoading(true);
    try {
      const data = await cartService.get();
      setCart(data);
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  // Load cart once the auth probe has resolved, and again whenever the
  // logged-in user identity changes (login → merged cart, logout → guest cart).
  useEffect(() => {
    if (authLoading) return;
    refreshCart().catch(() => setCart(EMPTY_CART));
  }, [authLoading, user?.id, refreshCart]);

  const addToCart = useCallback(async (productId, quantity = 1) => {
    const data = await cartService.add(productId, quantity);
    setCart(data);
    return data;
  }, []);

  const updateQuantity = useCallback(async (productId, quantity) => {
    const data = await cartService.updateQuantity(productId, quantity);
    setCart(data);
    return data;
  }, []);

  const removeItem = useCallback(async (productId) => {
    const data = await cartService.remove(productId);
    setCart(data);
    return data;
  }, []);

  const clearCart = useCallback(async () => {
    const data = await cartService.clear();
    setCart(data);
    return data;
  }, []);

  const value = useMemo(
    () => ({
      items: cart.items,
      subtotal: cart.subtotal,
      count: cart.count,
      loading,
      addToCart,
      updateQuantity,
      removeItem,
      clearCart,
      refreshCart,
    }),
    [cart, loading, addToCart, updateQuantity, removeItem, clearCart, refreshCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
