import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import productService from '../../services/product.service';
import { useCart } from '../../hooks/useCart';
import { useToast } from '../../components/Toast/ToastContext';
import Spinner from '../../components/Spinner/Spinner';
import { getErrorMessage } from '../../services/api';
import styles from './ProductDetail.module.css';

/**
 * Single product page: large image, full description, price, stock, and an
 * add-to-cart control with a quantity selector.
 */
export default function ProductDetail() {
  const { id } = useParams();
  const { addToCart } = useCart();
  const toast = useToast();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    productService
      .getById(id)
      .then((data) => {
        if (active) setProduct(data);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Product not found'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const onAdd = async () => {
    setAdding(true);
    try {
      await addToCart(product.id, quantity);
      toast.success(`${product.title} added to cart`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not add to cart'));
    } finally {
      setAdding(false);
    }
  };

  if (loading) return <Spinner label="Loading product..." />;

  if (error || !product) {
    return (
      <div className={styles.error}>
        <p>{error || 'Product not found'}</p>
        <Link to="/">Back to products</Link>
      </div>
    );
  }

  const outOfStock = product.stock <= 0;
  const maxQty = Math.min(product.stock, 10);

  return (
    <div className={styles.layout}>
      <div className={styles.imageCol}>
        <img src={product.image} alt={product.title} className={styles.image} />
      </div>

      <div className={styles.infoCol}>
        <h1 className={styles.title}>{product.title}</h1>
        <span className={styles.brand}>by {product.brand}</span>

        <div className={styles.rating}>
          <span className={styles.stars}>{'★'.repeat(Math.round(product.rating))}</span>
          <span className={styles.ratingNum}>{Number(product.rating).toFixed(1)} out of 5</span>
        </div>

        <p className={styles.category}>Category: {product.category}</p>
        <p className={styles.description}>{product.description}</p>
      </div>

      <aside className={styles.buyBox}>
        <div className={styles.price}>${Number(product.price).toFixed(2)}</div>
        <span className={outOfStock ? styles.outStock : styles.inStock}>
          {outOfStock ? 'Currently unavailable' : `In stock (${product.stock})`}
        </span>

        {!outOfStock && (
          <label className={styles.qtyLabel}>
            Qty:
            <select value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
              {Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}

        <button className={styles.addBtn} onClick={onAdd} disabled={adding || outOfStock}>
          {adding ? 'Adding…' : 'Add to Cart'}
        </button>
      </aside>
    </div>
  );
}
