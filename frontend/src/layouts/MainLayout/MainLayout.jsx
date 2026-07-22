import { Outlet } from 'react-router-dom';
import Header from '../../components/Header/Header';
import styles from './MainLayout.module.css';

/**
 * App shell: persistent header + routed page content + footer.
 */
export default function MainLayout() {
  return (
    <div className={styles.shell}>
      <Header />
      <main className={styles.main}>
        <Outlet />
      </main>
      <footer className={styles.footer}>
        <p>© {new Date().getFullYear()} Amazon Clone — demo project. Not affiliated with Amazon.</p>
      </footer>
    </div>
  );
}
