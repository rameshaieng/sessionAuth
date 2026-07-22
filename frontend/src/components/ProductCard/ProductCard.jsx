import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useCart } from '../../hooks/useCart';
import { useToast } from '../Toast/ToastContext';
import { getErrorMessage } from '../../services/api';
import styles from './ProductCard.module.css';

/**
 * Product grid card: image, title, brand, rating, price, and an
 * add-to-cart button with a pending state.
 */
export default function ProductCard({ product }) {
  const { addToCart } = useCart();
  const toast = useToast();
  const [adding, setAdding] = useState(false);

  const outOfStock = product.stock <= 0;

  const onAdd = async () => {
    setAdding(true);
    try {
      await addToCart(product.id, 1);
      toast.success(`${product.title} added to cart`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not add to cart'));
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className={styles.card}>
      <Link to={`/product/${product.id}`} className={styles.imageWrap}>
        <img src={product.image} alt={product.title} loading="lazy" className={styles.image} />
      </Link>

      <div className={styles.body}>
        <Link to={`/product/${product.id}`} className={styles.title}>
          {product.title}
        </Link>
        <span className={styles.brand}>{product.brand}</span>

        <div className={styles.rating} aria-label={`Rating ${product.rating} out of 5`}>
          <span className={styles.stars}>{'★'.repeat(Math.round(product.rating))}</span>
          <span className={styles.ratingNum}>{Number(product.rating).toFixed(1)}</span>
        </div>

        <div className={styles.price}>
          <span className={styles.currency}>$</span>
          <span className={styles.amount}>{Number(product.price).toFixed(2)}</span>
        </div>

        <span className={outOfStock ? styles.outStock : styles.inStock}>
          {outOfStock ? 'Out of stock' : 'In stock'}
        </span>

        <button className={styles.addBtn} onClick={onAdd} disabled={adding || outOfStock}>
          {adding ? 'Adding…' : 'Add to Cart'}
        </button>
      </div>
    </div>
  );
}
