import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../components/Toast/ToastContext';
import {
  collectErrors,
  validateEmail,
  validateMobile,
  validatePassword,
  validateRequired,
  PASSWORD_HINT,
} from '../../utils/validators';
import { getErrorMessage } from '../../services/api';
import styles from './Auth.module.css';

/**
 * Registration page. Full client-side validation mirroring the backend
 * password policy. On success, routes to /login (registration does not
 * auto-login by design).
 */
export default function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    mobile: '',
    password: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const fieldErrors = collectErrors({
      first_name: () => validateRequired(form.first_name, 'First name'),
      last_name: () => validateRequired(form.last_name, 'Last name'),
      email: () => validateEmail(form.email),
      mobile: () => validateMobile(form.mobile),
      password: () => validatePassword(form.password),
    });
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) return;

    setSubmitting(true);
    try {
      await register(form);
      toast.success('Account created! Please sign in.');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name, label, type = 'text', autoComplete) => (
    <label className={styles.label}>
      {label}
      <input
        className={`${styles.input} ${errors[name] ? styles.invalid : ''}`}
        type={type}
        name={name}
        value={form[name]}
        onChange={onChange}
        autoComplete={autoComplete}
      />
      {errors[name] && <span className={styles.fieldError}>{errors[name]}</span>}
    </label>
  );

  return (
    <div className={styles.wrap}>
      <form className={styles.card} onSubmit={onSubmit} noValidate>
        <h1 className={styles.heading}>Create account</h1>

        <div className={styles.row}>
          {field('first_name', 'First name', 'text', 'given-name')}
          {field('last_name', 'Last name', 'text', 'family-name')}
        </div>

        {field('email', 'Email', 'email', 'email')}
        {field('mobile', 'Mobile number', 'tel', 'tel')}

        <label className={styles.label}>
          Password
          <input
            className={`${styles.input} ${errors.password ? styles.invalid : ''}`}
            type="password"
            name="password"
            value={form.password}
            onChange={onChange}
            autoComplete="new-password"
          />
          {errors.password ? (
            <span className={styles.fieldError}>{errors.password}</span>
          ) : (
            <span className={styles.hint}>{PASSWORD_HINT}</span>
          )}
        </label>

        <button type="submit" className={styles.submit} disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>

        <p className={styles.switch}>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
