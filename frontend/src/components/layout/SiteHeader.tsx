import { Bell, LogOut, Menu, PackageCheck, Search, Settings, ShoppingCart, TicketPercent, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../../features/store/StoreContext';

import { NotificationBell } from '../../features/notifications/Notifications';
import { useBlukBalance } from '../../features/rewards/BlukBalanceContext';

export function SiteHeader() {
  const location = useLocation();
  const navigate = useNavigate();
  const [accountOpen, setAccountOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [search, setSearch] = useState('');
  const navTrigger = useRef<HTMLButtonElement>(null);
  const navPanel = useRef<HTMLElement>(null);
  const closeNav = () => { setNavOpen(false); if (navOpen) navTrigger.current?.focus(); };
  const accountDropdown=useRef<HTMLDivElement>(null);
  const accountTrigger=useRef<HTMLButtonElement>(null);
  const { user, authReady, cartCount, setLoginOpen, logout } = useStore();
  const { balance, balanceReady } = useBlukBalance();
  const rewardsArea = location.pathname === '/rewards' || location.pathname.startsWith('/rewards/');
  const showBalance = rewardsArea && balanceReady && balance !== null;
  const bluk = authReady && user?.role !== 'admin' ? <Link className="header-bluk-link rewards-balance" to="/rewards" aria-label="Mở phần thưởng Bluk" title="Bluk Rewards"><img src="/figma-assets/275-6020-BlukRewardsCoin.svg" alt="" width="27" height="27"/>{showBalance && <strong aria-live="polite">{balance.toLocaleString('vi-VN')} <small>Bluk</small></strong>}</Link> : null;
  const home = location.pathname === '/';
  const account = location.pathname.startsWith('/account') || location.pathname === '/orders';
  const bookDetail = /^\/books\/[^/]+\/?$/.test(location.pathname);
  useEffect(()=>{setAccountOpen(false)},[location.pathname,location.hash]);
  useEffect(() => { setNavOpen(false); }, [location.pathname, location.hash]);
  useEffect(() => {
    if (!navOpen) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') { setNavOpen(false); navTrigger.current?.focus(); } };
    const outside = (event: PointerEvent) => { if (!navPanel.current?.contains(event.target as Node) && !navTrigger.current?.contains(event.target as Node)) setNavOpen(false); };
    document.addEventListener('keydown', close); document.addEventListener('pointerdown', outside);
    return () => { document.removeEventListener('keydown', close); document.removeEventListener('pointerdown', outside); };
  }, [navOpen]);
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
      <Link className="brand" to="/"><span className="brand-icon"><img className="brand-logo" src="/figma-assets/275-6020-Rectangle.png" alt="" width="44" height="42"/></span>BlueBook</Link>
      <button ref={navTrigger} type="button" className="mobile-nav-trigger" aria-label="Điều hướng chính" aria-expanded={navOpen} aria-controls="primary-navigation" onClick={() => setNavOpen(value => !value)}><Menu size={18}/></button>
      <nav ref={navPanel} id="primary-navigation" data-open={navOpen} aria-label="Điều hướng"><Link to="/books" aria-current={location.pathname==='/books'?'page':undefined} onClick={closeNav}>Khám phá</Link><Link to="/#categories" onClick={closeNav}>Danh mục</Link><Link to="/books" onClick={closeNav}>Sách mới</Link><Link to="/#featured-stage" aria-current={home&&location.hash==='#featured-stage'?'page':undefined} onClick={closeNav}>Nổi bật</Link><Link to="/#about" aria-current={home&&location.hash==='#about'?'page':undefined} onClick={closeNav}>Về chúng tôi</Link></nav>
      <form className="header-search" role="search" onSubmit={event => { event.preventDefault(); navigate(`/books${search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ''}`); }}><button type="submit" aria-label="Tìm kiếm sách"><Search size={16}/></button><input aria-label="Tìm sách hoặc tác giả" placeholder="Tìm sách, tác giả..." value={search} onChange={event=>setSearch(event.target.value)}/></form>
      <div className="header-actions">{!authReady ? <span className="header-note">Đang kiểm tra phiên...</span> : user ? <><span className="header-note">Xin chào, {user.name.split(' ').slice(-1)}</span>{user.role === 'customer' && <NotificationBell key={user.id}/>}<div className="account-dropdown" ref={accountDropdown}><button ref={accountTrigger} className="account-button" onClick={() => setAccountOpen(current=>!current)} aria-label="Mở tài khoản" aria-expanded={accountOpen} aria-controls="account-dropdown-menu">{user.avatarUrl ? <img src={user.avatarUrl} alt=""/> : <UserRound size={18}/>}</button>{accountOpen && <div id="account-dropdown-menu" className="account-menu"><div><b>{user.name}</b><small>{user.email}</small></div>{user.role === 'customer' && <><button onClick={() => { navigate('/account/profile'); setAccountOpen(false); }}><UserRound/>Tài khoản</button><button onClick={() => { navigate('/account/vouchers'); setAccountOpen(false); }}><TicketPercent/>Ví voucher</button><button onClick={() => { navigate('/orders'); setAccountOpen(false); }}><PackageCheck/>Đơn của tôi</button></>}{user.role === 'admin' && <button onClick={() => { navigate('/admin'); setAccountOpen(false); }}><Settings/>Trang quản trị</button>}<button onClick={signOut}><LogOut/>Đăng xuất</button></div>}</div>{user.role === 'customer' && <button className="icon-button cart-button" onClick={() => navigate('/cart')} aria-label="Giỏ hàng">{bookDetail ? <><img className="detail-cart-background" src="/book-detail-assets/cart-background.svg" alt=""/><img className="detail-cart-icon" src="/book-detail-assets/cart-icon.svg" alt=""/></> : <ShoppingCart size={20}/>} {cartCount > 0 && <span>{cartCount}</span>}</button>}{bluk}</> : <><button className="login-button" onClick={() => setLoginOpen(true)}><UserRound size={17}/>Đăng nhập</button><button className="icon-button" aria-label="Thông báo" onClick={() => setLoginOpen(true)}><Bell size={20}/></button><button className="icon-button cart-button" aria-label="Giỏ hàng" onClick={() => setLoginOpen(true)}><ShoppingCart size={20}/></button>{bluk}</>}</div>
    </div></header>
  );
}
