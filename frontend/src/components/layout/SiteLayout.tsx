import { BookOpen, LogOut, PackageCheck, Settings, ShoppingBag, TicketPercent, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../../features/store/StoreContext';
import { CartDrawer } from '../CartDrawer';
import { LoginModal } from '../LoginModal';
import type { User } from '../../types/app';

export function SiteLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [accountOpen, setAccountOpen] = useState(false);
  const { user, authReady, cart, cartCount, loginOpen, miniCartOpen, setLoginOpen, setMiniCartOpen, completeLogin, logout, changeCart } = useStore();
  const home = location.pathname === '/';
  useEffect(() => {
    if (location.hash) setTimeout(() => document.querySelector(location.hash)?.scrollIntoView({ behavior: 'smooth' }), 0);
    else window.scrollTo({ top: 0, left: 0 });
  }, [location.pathname, location.hash]);
  const loggedIn = (next: User) => {
    completeLogin(next);
    if (next.role === 'admin') navigate('/admin');
  };
  const signOut = async () => { await logout(); setAccountOpen(false); navigate('/'); };
  return <>
    <header className={`site-header ${home ? 'store-header' : 'customer-header'}`}><div className="wrap header-inner">
      <Link className="brand" to="/"><span className="brand-icon"><BookOpen size={22}/></span>BlueBook<span className="brand-dot">.</span></Link>
      <nav aria-label="Điều hướng"><Link to="/books" aria-current={location.pathname==='/books'?'page':undefined}>Khám phá</Link><Link to="/#featured-stage" aria-current={home&&location.hash==='#featured-stage'?'page':undefined}>Nổi bật</Link><Link to="/#about" aria-current={home&&location.hash==='#about'?'page':undefined}>Về chúng tôi</Link></nav>
      <div className="header-actions">{!authReady ? <span className="header-note">Đang kiểm tra phiên...</span> : user ? <><span className="header-note">Xin chào, {user.name.split(' ').slice(-1)}</span><button className="account-button" onClick={() => setAccountOpen(!accountOpen)} aria-label="Mở tài khoản">{user.avatarUrl ? <img src={user.avatarUrl} alt=""/> : <UserRound size={18}/>}</button>{accountOpen && <div className="account-menu"><div><b>{user.name}</b><small>{user.email}</small></div>{user.role === 'customer' && <><button onClick={() => { navigate('/account/profile'); setAccountOpen(false); }}><UserRound/>Tài khoản</button><button onClick={() => { navigate('/account/vouchers'); setAccountOpen(false); }}><TicketPercent/>Ví voucher</button><button onClick={() => { navigate('/orders'); setAccountOpen(false); }}><PackageCheck/>Đơn của tôi</button></>}{user.role === 'admin' && <button onClick={() => { navigate('/admin'); setAccountOpen(false); }}><Settings/>Trang quản trị</button>}<button onClick={signOut}><LogOut/>Đăng xuất</button></div>}{user.role === 'customer' && <button className="icon-button cart-button" onClick={() => navigate('/cart')} aria-label="Giỏ hàng"><ShoppingBag size={20}/>{cartCount > 0 && <span>{cartCount}</span>}</button>}</> : <button className="login-button" onClick={() => setLoginOpen(true)}><UserRound size={17}/>Đăng nhập</button>}</div>
    </div></header>
    <Outlet/>
    <footer className="wrap footer customer-footer"><Link className="brand" to="/">BlueBook<span className="brand-dot">.</span></Link><span>© 2026 BlueBook · Không gian dành cho người yêu sách</span><span>React + NestJS + PostgreSQL</span></footer>
    {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} onLogin={loggedIn}/>} {miniCartOpen && user && <CartDrawer lines={cart} onChange={changeCart} onClose={() => setMiniCartOpen(false)}/>}
  </>;
}
