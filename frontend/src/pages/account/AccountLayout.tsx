import { NavLink, Outlet } from "react-router-dom";

const sections = [
  ["/account/profile", "Thông tin cá nhân"],
  ["/account/addresses", "Sổ địa chỉ"],
  ["/account/membership", "Hạng thành viên"],
  ["/account/vouchers", "Ví voucher"],
  ["/account/refunds", "Hoàn tiền"],
  ["/account/security", "Bảo mật"],
  ["/orders", "Đơn hàng"],
];

export function AccountLayout() {
  return (
    <main className="customer-page account-page">
      <div className="page-container wrap account-layout">
        <nav className="account-nav" aria-label="Tài khoản">
          {sections.map(([to, label], index) => (
            <NavLink key={to} to={to}>
              {({ isActive }) => (
                <>
                  <img
                    src={`/account-assets/${isActive ? "activeIcon" : index ? "imgIcon" : "inactiveimgIcon"}${index || ""}.svg`}
                    alt=""
                  />
                  {label}
                </>
              )}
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
