/**
 * Frontend validation helpers. Mirror the backend rules so users get
 * immediate feedback; the backend remains the source of truth.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_RE = /^[0-9]{10,15}$/;
const STRONG_PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export const PASSWORD_HINT =
  'At least 8 characters with uppercase, lowercase, a number, and a special character.';

export function validateEmail(value) {
  if (!value?.trim()) return 'Email is required';
  if (!EMAIL_RE.test(value.trim())) return 'Enter a valid email address';
  return '';
}

export function validateMobile(value) {
  if (!value?.trim()) return 'Mobile number is required';
  if (!MOBILE_RE.test(value.trim())) return 'Enter a valid mobile number (10–15 digits)';
  return '';
}

export function validatePassword(value) {
  if (!value) return 'Password is required';
  if (!STRONG_PASSWORD_RE.test(value)) return PASSWORD_HINT;
  return '';
}

export function validateRequired(value, label) {
  if (!value?.trim()) return `${label} is required`;
  return '';
}

/**
 * Run a field-name → validator-fn map and return an errors object.
 * @param {Record<string, () => string>} rules
 * @returns {Record<string, string>} only non-empty error entries
 */
export function collectErrors(rules) {
  const errors = {};
  for (const [field, run] of Object.entries(rules)) {
    const message = run();
    if (message) errors[field] = message;
  }
  return errors;
}
