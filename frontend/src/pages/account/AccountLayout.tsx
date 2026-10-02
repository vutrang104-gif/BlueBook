import {
  Crown,
  KeyRound,
  MapPin,
  PackageCheck,
  TicketPercent,
  UserRound,
  WalletCards,
} from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";

export function AccountLayout() {
  return (
    <main className="customer-page account-page">
      <div className="wrap account-layout">
        <nav className="account-nav" aria-label="Tài khoản">
          <NavLink to="/account/profile">
            <UserRound />
            Thông tin cá nhân
          </NavLink>
          <NavLink to="/account/addresses">
            <MapPin />
            Sổ địa chỉ
          </NavLink>
          <NavLink to="/account/membership">
            <Crown />
            Hạng thành viên
          </NavLink>
          <NavLink to="/account/vouchers">
            <TicketPercent />
            Ví voucher
          </NavLink>
          <NavLink to="/account/refunds">
            <WalletCards />
            Hoàn tiền
          </NavLink>
          <NavLink to="/account/security">
            <KeyRound />
            Bảo mật
          </NavLink>
          <NavLink to="/orders">
            <PackageCheck />
            Đơn hàng
          </NavLink>
        </nav>
        <section className="account-content">
          <Outlet />
        </section>
      </div>
    </main>
  );
}
