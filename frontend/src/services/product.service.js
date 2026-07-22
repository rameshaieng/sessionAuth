import api from './api';

/**
 * Product catalog API calls.
 */
const productService = {
  async list(params = {}) {
    const { data } = await api.get('/products', { params });
    return data.data; // { items, pagination }
  },

  async getById(id) {
    const { data } = await api.get(`/products/${id}`);
    return data.data.product;
  },
};

export default productService;
