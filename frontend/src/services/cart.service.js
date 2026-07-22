import api from './api';

/**
 * Cart API calls. Every response returns the full cart view
 * ({ items, subtotal, count }) so the UI can stay authoritative.
 */
const cartService = {
  async get() {
    const { data } = await api.get('/cart');
    return data.data;
  },

  async add(productId, quantity = 1) {
    const { data } = await api.post('/cart', { product_id: productId, quantity });
    return data.data;
  },

  async updateQuantity(productId, quantity) {
    const { data } = await api.put(`/cart/${productId}`, { quantity });
    return data.data;
  },

  async remove(productId) {
    const { data } = await api.delete(`/cart/${productId}`);
    return data.data;
  },

  async clear() {
    const { data } = await api.delete('/cart');
    return data.data;
  },
};

export default cartService;
