import { useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../../features/store/StoreContext';
import { CartDrawer } from '../CartDrawer';
import { LoginModal } from '../LoginModal';
import type { User } from '../../types/app';
import { BlukBalanceProvider } from '../../features/rewards/BlukBalanceContext';
import { NotificationsProvider } from '../../features/notifications/Notifications';
import { SiteHeader } from './SiteHeader';

export function SiteLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, cart, loginOpen, miniCartOpen, setLoginOpen, setMiniCartOpen, completeLogin, changeCart } = useStore();
  const account = location.pathname.startsWith('/account') || location.pathname === '/orders';
  const bookDetail = /^\/books\/[^/]+\/?$/.test(location.pathname);
  const area = location.pathname === '/' ? 'home' : location.pathname === '/rewards' ? 'rewards' : account ? 'account' : bookDetail ? 'book-detail' : location.pathname === '/books' ? 'catalog' : 'customer';
  useEffect(() => {
    if (location.hash) setTimeout(() => document.querySelector(location.hash)?.scrollIntoView({ behavior: 'smooth' }), 0);
    else window.scrollTo({ top: 0, left: 0 });
  }, [location.pathname, location.hash]);
  const loggedIn = (next: User) => {
    completeLogin(next);
    if (next.role === 'admin') navigate('/admin');
  };
  return <BlukBalanceProvider><NotificationsProvider>
    <div className="site-shell" data-area={area}>
    <SiteHeader/>
    <div className="site-page-content"><Outlet/></div>
    <footer className="site-footer"><div className={`page-container footer customer-footer ${account ? 'account-site-footer' : bookDetail ? 'book-detail-footer' : ''}`}><Link className="brand" to="/">BlueBook<span className="brand-dot">.</span></Link><span>© 2026 BlueBook · Không gian dành cho người yêu sách</span><span>React + NestJS + PostgreSQL</span></div></footer>
    </div>
    {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} onLogin={loggedIn}/>} {miniCartOpen && user && <CartDrawer lines={cart} onChange={changeCart} onClose={() => setMiniCartOpen(false)}/>}
  </NotificationsProvider></BlukBalanceProvider>;
}
