import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../hooks/useCart';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../components/Toast/ToastContext';
import CartItem from '../../components/CartItem/CartItem';
import Spinner from '../../components/Spinner/Spinner';
import { getErrorMessage } from '../../services/api';
import styles from './Cart.module.css';

/**
 * Shopping cart page. Public to guests and users alike. Lists items, shows
 * a live order summary (subtotal + total item count), and allows clearing.
 */
export default function Cart() {
  const { items, subtotal, count, loading, clearCart } = useCart();
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const [clearing, setClearing] = useState(false);

  const onClear = async () => {
    setClearing(true);
    try {
      await clearCart();
      toast.info('Cart cleared');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not clear cart'));
    } finally {
      setClearing(false);
    }
  };

  if (loading && items.length === 0) return <Spinner label="Loading your cart..." />;

  if (items.length === 0) {
    return (
      <div className={styles.empty}>
        <h1>Your Amazon Clone Cart is empty</h1>
        <p>Check your saved items or continue shopping.</p>
        <Link to="/" className={styles.shopBtn}>
          Continue shopping
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.layout}>
      <section className={styles.itemsPanel}>
        <div className={styles.panelHead}>
          <h1>Shopping Cart</h1>
          <button className={styles.clearBtn} onClick={onClear} disabled={clearing}>
            {clearing ? 'Clearing…' : 'Clear cart'}
          </button>
        </div>

        {items.map((item) => (
          <CartItem key={item.product_id} item={item} />
        ))}

        <div className={styles.subtotalRow}>
          Subtotal ({count} item{count !== 1 ? 's' : ''}):{' '}
          <span className={styles.subtotalAmount}>${subtotal.toFixed(2)}</span>
        </div>
      </section>

      <aside className={styles.summary}>
        <div className={styles.summaryTotal}>
          Subtotal ({count} item{count !== 1 ? 's' : ''}):
          <strong> ${subtotal.toFixed(2)}</strong>
        </div>
        {!isAuthenticated && (
          <p className={styles.signinNote}>
            <Link to="/login">Sign in</Link> to save your cart and check out.
          </p>
        )}
        <button className={styles.checkoutBtn} disabled title="Checkout is out of scope for this demo">
          Proceed to checkout
        </button>
        <p className={styles.demoNote}>Checkout is not part of this demo.</p>
      </aside>
    </div>
  );
}
