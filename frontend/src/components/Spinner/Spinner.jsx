import styles from './Spinner.module.css';

/**
 * Centered loading spinner with an optional label.
 */
export default function Spinner({ label = 'Loading...' }) {
  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <div className={styles.spinner} />
      <span className={styles.label}>{label}</span>
    </div>
  );
}
