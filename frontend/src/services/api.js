import axios from 'axios';

/**
 * Shared axios instance. `withCredentials: true` ensures the session cookie
 * is sent on every request and stored from every response — the backbone of
 * cookie-based auth.
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Optional hook the app installs so a 401 anywhere can trigger a global
 * "session expired" reaction (clear auth state + redirect to /login).
 */
let onUnauthorized = null;
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

// Response interceptor: surface a clean error message and handle 401 globally.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    // Ignore 401s from the session-probe endpoint (expected when logged out).
    const url = error?.config?.url || '';
    if (status === 401 && !url.includes('/auth/me') && typeof onUnauthorized === 'function') {
      onUnauthorized();
    }
    return Promise.reject(error);
  }
);

/**
 * Normalize an axios error into a user-facing message.
 * @param {unknown} error
 * @param {string} fallback
 * @returns {string}
 */
export function getErrorMessage(error, fallback = 'Something went wrong') {
  const data = error?.response?.data;
  if (data?.errors?.length) {
    return data.errors[0].message;
  }
  return data?.message || error?.message || fallback;
}

export default api;
