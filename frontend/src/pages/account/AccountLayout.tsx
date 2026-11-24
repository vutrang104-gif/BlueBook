import { Link, NavLink, Outlet } from "react-router-dom";
import { useStore } from '../../features/store/StoreContext';

const sections = [
  ["/account/profile", "Thông tin cá nhân", ""],
  ["/orders", "Đơn hàng của tôi", "6"],
  ["/account/addresses", "Sổ địa chỉ", "1"],
  ["/account/vouchers", "Ví voucher", "3"],
  ["/account/membership", "Hạng thành viên", "2"],
  ["/account/security", "Bảo mật", "5"],
  ["/account/refunds", "Hoàn tiền", "4"],
];

export function AccountLayout() {
  const { user } = useStore();
  return (
    <main className="customer-page account-page">
      <nav className="wrap account-breadcrumb bb-breadcrumb" aria-label="Đường dẫn"><Link to="/">Trang chủ</Link><span>/</span><span>Tài khoản</span></nav>
      <div className="page-container wrap account-layout">
        <nav className="account-nav" aria-label="Tài khoản">
          <div className="account-reader"><div>{user?.avatarUrl ? <img src={user.avatarUrl} alt=""/> : <img src="/account-assets/imgProfileIcon.svg" alt=""/>}</div><strong>{user?.name}</strong><span>Thành viên BlueBook</span></div><span className="account-nav-caption">TÀI KHOẢN</span>
          {sections.map(([to, label, index]) => (
            <NavLink key={to} to={to}>
              <span className="account-nav-icon" aria-hidden="true" style={{maskImage:`url('/account-assets/${index ? 'imgIcon' : 'inactiveimgIcon'}${index}.svg')`}}/>
              {label}
            </NavLink>
          ))}
        </nav>
        <section className="account-content">
          <Outlet />
        </section>
      </div>
    </main>
  );
}
