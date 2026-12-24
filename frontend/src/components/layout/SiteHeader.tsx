import { Bell, LogOut, Menu, PackageCheck, Search, Settings, ShoppingCart, TicketPercent, UserRound } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../../features/store/StoreContext';
import { StoreDiscoveryDialog } from './StoreDiscoveryDialog';

import { NotificationBell } from '../../features/notifications/Notifications';
import { useBlukBalance } from '../../features/rewards/BlukBalanceContext';
import { isEditorialPath } from '../../pages/storeEditorialData';
import './bluk-coin.css';

export function SiteHeader({ storefront = false }: { storefront?: boolean }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [accountOpen, setAccountOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [discovery, setDiscovery] = useState<'categories' | 'search' | null>(null);
  const [search, setSearch] = useState('');
  const navTrigger = useRef<HTMLButtonElement>(null);
  const navPanel = useRef<HTMLElement>(null);
  const closeNav = () => { setNavOpen(false); if (navOpen) navTrigger.current?.focus(); };
  const accountDropdown=useRef<HTMLDivElement>(null);
  const accountTrigger=useRef<HTMLButtonElement>(null);
  const { user, authReady, cartCount, setLoginOpen, logout } = useStore();
  const { balance, balanceReady } = useBlukBalance();
  const rewardsArea = location.pathname === '/rewards' || location.pathname.startsWith('/rewards/');
  const notificationsArea = location.pathname === '/notifications';
  const orderDetailArea = location.pathname === '/orders' && new URLSearchParams(location.search).has('orderId');
  const home = location.pathname === '/';
  const bookDetail = /^\/books\/[^/]+\/?$/.test(location.pathname);
  const account = location.pathname.startsWith('/account') || location.pathname === '/orders';
  const editorial = storefront || home || bookDetail || account || isEditorialPath(location.pathname) || ['/saved', '/books', '/cart'].includes(location.pathname);
  const showBalance = (rewardsArea || notificationsArea || editorial || orderDetailArea) && balanceReady && balance !== null;
  const bluk = authReady && user?.role !== 'admin' ? <Link className="header-bluk-link rewards-balance" to="/rewards" aria-label="Mở phần thưởng Bluk" title="Bluk Rewards">{rewardsArea ? <span className="bluk-coin-art" aria-hidden="true"/> : <img src="/bluebook/version-a/bluk/coin-book.png" alt="" width="27" height="27"/>}{showBalance && <strong aria-live="polite">{balance.toLocaleString('vi-VN')}{rewardsArea && <> <small>Bluk</small></>}</strong>}</Link> : null;
  const compact = !storefront && (rewardsArea || notificationsArea);
  const versionABrand = compact || editorial;
  const accountArt = "/bluebook/version-a/account";
  useEffect(()=>{setAccountOpen(false)},[location.pathname,location.hash]);
  useEffect(() => { setNavOpen(false); setDiscovery(null); }, [location.pathname, location.hash, location.search]);
  useEffect(() => {
    if (location.pathname === '/books') setSearch(new URLSearchParams(location.search).get('q') ?? '');
  }, [location.pathname, location.search]);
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
  const searchCatalog = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const filters = new URLSearchParams(location.pathname === '/books' ? location.search : '');
    if (search.trim()) filters.set('q', search.trim());
    else filters.delete('q');
    filters.delete('page');
    navigate({ pathname: '/books', search: filters.toString() });
  };
  return (
    <header className="site-header" data-compact={compact || undefined} data-editorial={editorial || undefined} data-order-detail={orderDetailArea || undefined} data-page-area={account ? "account" : bookDetail ? "book-detail" : undefined}><div className="page-container header-inner">
      <Link className="brand" to="/"><span className="brand-icon"><img className="brand-logo" src={versionABrand ? `${accountArt}/mascot.png` : "/figma-assets/275-6020-Rectangle.png"} alt="" width={versionABrand ? 48 : 44} height={versionABrand ? 48 : 42}/></span>{versionABrand ? "bluebook" : "BlueBook"}</Link>
      {compact ? <Link className="header-store-return" to="/">Trở về cửa hàng</Link> : <>
      {!account && <>
      <button ref={navTrigger} type="button" className="mobile-nav-trigger" aria-label="Điều hướng chính" aria-expanded={navOpen} aria-controls="primary-navigation" onClick={() => setNavOpen(value => !value)}><Menu size={18}/></button>
      <nav ref={navPanel} id="primary-navigation" data-open={navOpen} aria-label="Điều hướng">
        <Link className="store-category-trigger" to="/books" onClick={closeNav}><Menu size={18} aria-hidden="true"/>Danh mục sách</Link>
        <NavLink to="/discover" onClick={closeNav}>Khám phá</NavLink>
        <NavLink to="/new" onClick={closeNav}>Sách mới</NavLink>
        <NavLink to="/bestselling" onClick={closeNav}>Bán chạy</NavLink>
        {editorial ? <>
          <NavLink to="/collections/weekend" onClick={closeNav}>Bộ sưu tập</NavLink>
          <NavLink to="/combos" onClick={closeNav}>Combo sách</NavLink>
        </> : <Link to="/#featured-stage" onClick={closeNav}>Nổi bật</Link>}
        <NavLink to="/about" onClick={closeNav}>Về Bluebook</NavLink>
      </nav>
      </>}
      <form className="header-search store-search-inline" role="search" onSubmit={searchCatalog}>
        <button type="submit" aria-label="Tìm kiếm sách"><Search size={18} aria-hidden="true"/></button>
        <input type="search" aria-label="Tìm sách, tác giả hoặc chủ đề" placeholder="Tìm tên sách, tác giả hoặc chủ đề" value={search} onChange={event => setSearch(event.target.value)}/>
      </form>
      </>}
      <div className="header-actions">
        {!storefront && (rewardsArea || notificationsArea || orderDetailArea || (editorial && user?.role === 'customer')) && bluk}
        {user?.role === 'customer' && <NotificationBell key={user.id}/>}
        {user?.role !== 'admin' && <Link className="icon-button header-saved-books" to="/saved" aria-label="Sách đã lưu"><img src="/bluebook/version-a/heart-outline.svg" alt=""/><span>Đã lưu</span></Link>}
        {!authReady ? <span className="header-note">Đang kiểm tra phiên…</span> : user ? <>
          <span className="header-note">Xin chào, {user.name.split(' ').slice(-1)}</span>
          <div className="account-dropdown" ref={accountDropdown}>
            <button ref={accountTrigger} className="account-button" onClick={() => setAccountOpen(current => !current)} aria-label="Mở tài khoản" aria-expanded={accountOpen} aria-controls="account-dropdown-menu">
              {versionABrand ? <><img src={`${accountArt}/account.svg`} alt=""/><span>Tài khoản</span></> : user.avatarUrl ? <img src={user.avatarUrl} alt=""/> : <UserRound size={18}/>}
            </button>
            {accountOpen && <div id="account-dropdown-menu" className="account-menu">
              <div><b>{user.name}</b><small>{user.email}</small></div>
              {user.role === 'customer' && <>
                <button onClick={() => { navigate('/account/profile'); setAccountOpen(false); }}><UserRound/>Tài khoản</button>
                <button onClick={() => { navigate('/account/vouchers'); setAccountOpen(false); }}><TicketPercent/>Ví voucher</button>
                <button onClick={() => { navigate('/orders'); setAccountOpen(false); }}><PackageCheck/>Đơn của tôi</button>
              </>}
              {user.role === 'admin' && <button onClick={() => { navigate('/admin'); setAccountOpen(false); }}><Settings/>Trang quản trị</button>}
              <button onClick={signOut}><LogOut/>Đăng xuất</button>
            </div>}
          </div>
          {user.role === 'customer' && <button className="icon-button cart-button" onClick={() => navigate('/cart')} aria-label="Giỏ hàng">
            {versionABrand ? <><img className="header-bag-icon" src={`${accountArt}/bag.svg`} alt=""/><b className="header-cart-label">Giỏ hàng</b></> : <ShoppingCart size={20}/>}
            {cartCount > 0 && <span className="header-cart-count">{cartCount}</span>}
          </button>}
        </> : <>
          <button className="login-button" aria-label="Đăng nhập" onClick={() => setLoginOpen(true)}>{editorial ? <><img src={`${accountArt}/account.svg`} alt=""/><span>Tài khoản</span></> : <><UserRound size={17}/>Đăng nhập</>}</button>
          {!account && !editorial && <button className="icon-button" aria-label="Thông báo" onClick={() => setLoginOpen(true)}><Bell size={20}/></button>}
          <button className="icon-button cart-button" aria-label="Giỏ hàng" onClick={() => setLoginOpen(true)}>{editorial ? <><img className="header-bag-icon" src={`${accountArt}/bag.svg`} alt=""/><b className="header-cart-label">Giỏ hàng</b></> : <ShoppingCart size={20}/>}</button>
        </>}
        {!compact && !editorial && bluk}
      </div>
    </div>{discovery && <StoreDiscoveryDialog mode={discovery}
      current={new URLSearchParams(location.pathname === '/books' ? location.search : '')} onClose={() => setDiscovery(null)}/>}</header>
  );
}
