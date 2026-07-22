import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../hooks/useCart';
import { useToast } from '../Toast/ToastContext';
import styles from './Header.module.css';

const CATEGORIES = ['All', 'Electronics', 'Home & Kitchen', 'Fashion', 'Office'];

/**
 * Amazon-style header: logo, location, search bar with category dropdown,
 * language selector, account block (sign-in vs. greeting + logout),
 * Returns & Orders, and a live cart badge.
 */
export default function Header() {
  const { user, isAuthenticated, logout } = useAuth();
  const { count } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const [term, setTerm] = useState('');
  const [category, setCategory] = useState('All');

  const onSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (term.trim()) params.set('q', term.trim());
    if (category !== 'All') params.set('category', category);
    navigate(`/?${params.toString()}`);
  };

  const onLogout = async () => {
    try {
      await logout();
      toast.success('You have been signed out');
      navigate('/');
    } catch {
      toast.error('Could not sign out. Please try again.');
    }
  };

  return (
    <header className={styles.header}>
      <div className={styles.topRow}>
        {/* Logo */}
        <Link to="/" className={styles.logo} aria-label="Home">
          <span className={styles.logoText}>amazon</span>
          <span className={styles.logoDot}>.clone</span>
        </Link>

        {/* Deliver to / Location */}
        <div className={styles.location}>
          <span className={styles.locIcon} aria-hidden="true">
            📍
          </span>
          <div className={styles.locText}>
            <span className={styles.locLine1}>Deliver to</span>
            <span className={styles.locLine2}>India</span>
          </div>
        </div>

        {/* Search bar with category dropdown */}
        <form className={styles.search} onSubmit={onSearch} role="search">
          <select
            className={styles.categorySelect}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Search category"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            className={styles.searchInput}
            type="text"
            placeholder="Search products"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            aria-label="Search products"
          />
          <button type="submit" className={styles.searchBtn} aria-label="Search">
            🔍
          </button>
        </form>

        {/* Language selector */}
        <div className={styles.language}>
          <span className={styles.flag} aria-hidden="true">
            🇬🇧
          </span>
          <select aria-label="Language" defaultValue="EN" className={styles.langSelect}>
            <option value="EN">EN</option>
            <option value="HI">HI</option>
            <option value="TA">TA</option>
          </select>
        </div>

        {/* Account & Lists */}
        <div className={styles.account}>
          {isAuthenticated ? (
            <div className={styles.accountMenu}>
              <span className={styles.accLine1}>Hello, {user.first_name}</span>
              <span className={styles.accLine2}>Account & Lists</span>
            </div>
          ) : (
            <Link to="/login" className={styles.accountMenu}>
              <span className={styles.accLine1}>Hello, Sign in</span>
              <span className={styles.accLine2}>Account & Lists</span>
            </Link>
          )}
        </div>

        {/* Returns & Orders */}
        <div className={styles.orders}>
          <span className={styles.accLine1}>Returns</span>
          <span className={styles.accLine2}>& Orders</span>
        </div>

        {/* Cart with live badge */}
        <Link to="/cart" className={styles.cart} aria-label={`Cart, ${count} items`}>
          <span className={styles.cartIcon} aria-hidden="true">
            🛒
          </span>
          <span className={styles.cartBadge}>{count}</span>
          <span className={styles.cartText}>Cart</span>
        </Link>

        {/* Sign in / out action */}
        {isAuthenticated && (
          <button className={styles.logoutBtn} onClick={onLogout}>
            Logout
          </button>
        )}
      </div>

      {/* Secondary nav */}
      <nav className={styles.subNav} aria-label="Categories">
        {CATEGORIES.filter((c) => c !== 'All').map((c) => (
          <Link key={c} to={`/?category=${encodeURIComponent(c)}`} className={styles.subNavLink}>
            {c}
          </Link>
        ))}
      </nav>
    </header>
  );
}
