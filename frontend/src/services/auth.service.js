import api from './api';

/**
 * Auth API calls. Each returns the `data` payload from the response envelope.
 */
const authService = {
  async register(payload) {
    const { data } = await api.post('/auth/register', payload);
    return data.data;
  },

  async login(payload) {
    const { data } = await api.post('/auth/login', payload);
    return data.data.user;
  },

  async logout() {
    const { data } = await api.post('/auth/logout');
    return data;
  },

  /**
   * Probe the current session. Returns the user or null (never throws on 401).
   */
  async me() {
    try {
      const { data } = await api.get('/auth/me');
      return data.data.user;
    } catch (err) {
      if (err?.response?.status === 401) {
        return null;
      }
      throw err;
    }
  },
};

export default authService;
