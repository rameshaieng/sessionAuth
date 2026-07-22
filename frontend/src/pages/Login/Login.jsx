import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../components/Toast/ToastContext';
import { collectErrors, validateEmail, validateRequired } from '../../utils/validators';
import { getErrorMessage } from '../../services/api';
import styles from './Auth.module.css';

/**
 * Login page. Validates on submit, calls AuthContext.login (which triggers
 * the guest-cart merge server-side), then redirects to the originally
 * requested page or home.
 */
export default function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/';

  const [form, setForm] = useState({ email: '', password: '', rememberMe: false });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const fieldErrors = collectErrors({
      email: () => validateEmail(form.email),
      password: () => validateRequired(form.password, 'Password'),
    });
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) return;

    setSubmitting(true);
    try {
      const user = await login(form);
      toast.success(`Welcome back, ${user.first_name}!`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Login failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.wrap}>
      <form className={styles.card} onSubmit={onSubmit} noValidate>
        <h1 className={styles.heading}>Sign in</h1>

        <label className={styles.label}>
          Email
          <input
            className={`${styles.input} ${errors.email ? styles.invalid : ''}`}
            type="email"
            name="email"
            value={form.email}
            onChange={onChange}
            autoComplete="email"
          />
          {errors.email && <span className={styles.fieldError}>{errors.email}</span>}
        </label>

        <label className={styles.label}>
          Password
          <input
            className={`${styles.input} ${errors.password ? styles.invalid : ''}`}
            type="password"
            name="password"
            value={form.password}
            onChange={onChange}
            autoComplete="current-password"
          />
          {errors.password && <span className={styles.fieldError}>{errors.password}</span>}
        </label>

        <label className={styles.checkboxRow}>
          <input type="checkbox" name="rememberMe" checked={form.rememberMe} onChange={onChange} />
          Keep me signed in
        </label>

        <button type="submit" className={styles.submit} disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>

        <p className={styles.switch}>
          New to Amazon Clone? <Link to="/register">Create your account</Link>
        </p>
      </form>
    </div>
  );
}
