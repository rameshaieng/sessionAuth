import { useContext } from 'react';
import { CartContext } from '../contexts/CartContext';

/**
 * Access the cart context. Throws if used outside <CartProvider>.
 */
export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
