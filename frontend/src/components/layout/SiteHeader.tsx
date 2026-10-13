import { LogOut, PackageCheck, Settings, ShoppingBag, TicketPercent, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../../features/store/StoreContext';

import { NotificationBell } from '../../features/notifications/Notifications';
import { useBlukBalance } from '../../features/rewards/BlukBalanceContext';

export function SiteHeader() {
  const location = useLocation();
  const navigate = useNavigate();
  const [accountOpen, setAccountOpen] = useState(false);
  const accountDropdown=useRef<HTMLDivElement>(null);
  const accountTrigger=useRef<HTMLButtonElement>(null);
  const { user, authReady, cartCount, setLoginOpen, logout } = useStore();
  const { balance, balanceReady } = useBlukBalance();
  const rewardsArea = location.pathname === '/rewards' || location.pathname.startsWith('/rewards/');
  const showBalance = rewardsArea && balanceReady && balance !== null;
  const bluk = authReady && user?.role === 'customer' ? <Link className="header-bluk-link rewards-balance" to="/rewards" aria-label="Mở phần thưởng Bluk" title="Bluk Rewards" onKeyDown={event => { if (event.key === ' ') { event.preventDefault(); navigate('/rewards'); } }}><img src="/rewards-assets/bluk-coin.png" alt="" width="30" height="30"/><strong aria-live="polite">{showBalance && <>{balance.toLocaleString('vi-VN')} </>}<small>Bluk</small></strong></Link> : null;
  const home = location.pathname === '/';
  const account = location.pathname.startsWith('/account') || location.pathname === '/orders';
  const bookDetail = /^\/books\/[^/]+\/?$/.test(location.pathname);
  useEffect(()=>{setAccountOpen(false)},[location.pathname,location.hash]);
  useEffect(()=>{
    if(!accountOpen)return;
    const outside=(event:PointerEvent)=>{if(!accountDropdown.current?.contains(event.target as Node))setAccountOpen(false)};
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setAccountOpen(false);if(accountDropdown.current?.contains(document.activeElement))accountTrigger.current?.focus()}};
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape)};
  },[accountOpen]);
  const signOut = async () => { await logout(); setAccountOpen(false); navigate('/'); };
  return (
    <header className="site-header" data-page-area={account ? "account" : bookDetail ? "book-detail" : undefined}><div className="page-container header-inner">
      <Link className="brand" to="/"><span className="brand-icon"><img className="brand-logo" src="/brand-assets/bluebook-header-logo.jpg" alt="" width="40" height="40"/></span>BlueBook<span className="brand-dot">.</span></Link>
      <nav aria-label="Điều hướng"><Link to="/books" aria-current={location.pathname==='/books'?'page':undefined}>Khám phá</Link><Link to="/#featured-stage" aria-current={home&&location.hash==='#featured-stage'?'page':undefined}>Nổi bật</Link><Link to="/#about" aria-current={home&&location.hash==='#about'?'page':undefined}>Về chúng tôi</Link></nav>
      <div className="header-actions">{!authReady ? <span className="header-note">Đang kiểm tra phiên...</span> : user ? <><span className="header-note">Xin chào, {user.name.split(' ').slice(-1)}</span>{user.role === 'customer' && <NotificationBell key={user.id}/>}<div className="account-dropdown" ref={accountDropdown}><button ref={accountTrigger} className="account-button" onClick={() => setAccountOpen(current=>!current)} aria-label="Mở tài khoản" aria-expanded={accountOpen} aria-controls="account-dropdown-menu">{user.avatarUrl ? <img src={user.avatarUrl} alt=""/> : <UserRound size={18}/>}</button>{accountOpen && <div id="account-dropdown-menu" className="account-menu"><div><b>{user.name}</b><small>{user.email}</small></div>{user.role === 'customer' && <><button onClick={() => { navigate('/account/profile'); setAccountOpen(false); }}><UserRound/>Tài khoản</button><button onClick={() => { navigate('/account/vouchers'); setAccountOpen(false); }}><TicketPercent/>Ví voucher</button><button onClick={() => { navigate('/orders'); setAccountOpen(false); }}><PackageCheck/>Đơn của tôi</button></>}{user.role === 'admin' && <button onClick={() => { navigate('/admin'); setAccountOpen(false); }}><Settings/>Trang quản trị</button>}<button onClick={signOut}><LogOut/>Đăng xuất</button></div>}</div>{user.role === 'customer' && <button className="icon-button cart-button" onClick={() => navigate('/cart')} aria-label="Giỏ hàng">{bookDetail ? <><img className="detail-cart-background" src="/book-detail-assets/cart-background.svg" alt=""/><img className="detail-cart-icon" src="/book-detail-assets/cart-icon.svg" alt=""/></> : <ShoppingBag size={20}/>} {cartCount > 0 && <span>{cartCount}</span>}</button>}{bluk}</> : <><button className="login-button" onClick={() => setLoginOpen(true)}><UserRound size={17}/>Đăng nhập</button>{bluk}</>}</div>
    </div></header>
  );
}
