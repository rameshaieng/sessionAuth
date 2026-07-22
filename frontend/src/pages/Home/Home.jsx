import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import productService from '../../services/product.service';
import ProductCard from '../../components/ProductCard/ProductCard';
import Spinner from '../../components/Spinner/Spinner';
import { getErrorMessage } from '../../services/api';
import styles from './Home.module.css';

/**
 * Product catalog page. Reads `q` and `category` from the URL so the header
 * search and category links drive it, then fetches the matching products.
 */
export default function Home() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || '';

  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    productService
      .list({ q, category, limit: 12 })
      .then((data) => {
        if (!active) return;
        setProducts(data.items);
        setPagination(data.pagination);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Failed to load products'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, category]);

  if (loading) return <Spinner label="Loading products..." />;

  return (
    <div>
      <div className={styles.heading}>
        <h1 className={styles.title}>
          {q ? `Results for "${q}"` : category ? category : 'Featured products'}
        </h1>
        {pagination && <span className={styles.count}>{pagination.total} items</span>}
      </div>

      {error && <p className={styles.error}>{error}</p>}

      {!error && products.length === 0 && (
        <p className={styles.empty}>No products found. Try a different search or category.</p>
      )}

      <div className={styles.grid}>
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </div>
  );
}
