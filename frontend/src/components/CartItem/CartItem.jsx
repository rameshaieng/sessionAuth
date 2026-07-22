import { useState } from 'react';
import { useCart } from '../../hooks/useCart';
import { useToast } from '../Toast/ToastContext';
import { getErrorMessage } from '../../services/api';
import styles from './CartItem.module.css';

/**
 * A single cart line: image, title, price, quantity stepper, remove.
 * Quantity changes and removal go through CartContext so totals + the
 * header badge update instantly.
 */
export default function CartItem({ item }) {
  const { updateQuantity, removeItem } = useCart();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const changeQty = async (nextQty) => {
    if (nextQty < 1 || nextQty > item.stock) return;
    setBusy(true);
    try {
      await updateQuantity(item.product_id, nextQty);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update quantity'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await removeItem(item.product_id);
      toast.info('Item removed from cart');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not remove item'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.item}>
      <img src={item.image} alt={item.title} className={styles.image} />

      <div className={styles.details}>
        <span className={styles.title}>{item.title}</span>
        <span className={styles.brand}>{item.brand}</span>
        <span className={item.stock > 0 ? styles.inStock : styles.outStock}>
          {item.stock > 0 ? 'In stock' : 'Out of stock'}
        </span>

        <div className={styles.controls}>
          <div className={styles.stepper}>
            <button
              onClick={() => changeQty(item.quantity - 1)}
              disabled={busy || item.quantity <= 1}
              aria-label="Decrease quantity"
            >
              −
            </button>
            <span className={styles.qty}>{item.quantity}</span>
            <button
              onClick={() => changeQty(item.quantity + 1)}
              disabled={busy || item.quantity >= item.stock}
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>
          <span className={styles.divider}>|</span>
          <button className={styles.remove} onClick={remove} disabled={busy}>
            Delete
          </button>
        </div>
      </div>

      <div className={styles.lineTotal}>${Number(item.line_total).toFixed(2)}</div>
    </div>
  );
}
