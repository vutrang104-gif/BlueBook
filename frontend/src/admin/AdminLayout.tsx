import {
  BadgePercent,
  BarChart3,
  BookOpen,
  Boxes,
  FolderTree,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Megaphone,
  Moon,
  ReceiptText,
  ShoppingBag,
  Sun,
  UserRound,
  Users,
} from "lucide-react";
import { useRef, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useStore } from "../features/store/StoreContext";
import { OverlayScrollbar } from "./components/OverlayScrollbar";

const nav = [
  { label: "Tổng quan", to: "/admin", icon: LayoutDashboard, end: true },
  {
    group: "BÁN HÀNG",
    label: "Đơn hàng",
    to: "/admin/orders",
    icon: ReceiptText,
  },
  { group: "SẢN PHẨM", label: "Sách", to: "/admin/books", icon: BookOpen },
  { label: "Tác giả", to: "/admin/authors", icon: UserRound },
  { label: "Thể loại", to: "/admin/categories", icon: FolderTree },
  { label: "Tồn kho", to: "/admin/inventory", icon: Boxes },
  {
    group: "KHUYẾN MÃI",
    label: "Khuyến mãi",
    to: "/admin/promotions",
    icon: BadgePercent,
  },
  { label: "Quản lý chiến dịch", to: "/admin/campaigns", icon: Megaphone },
  { group: "KHÁCH HÀNG", label: "Tài khoản", to: "/admin/users", icon: Users },
  { label: "Đánh giá", to: "/admin/reviews", icon: MessageSquare },
  {
    group: "BÁO CÁO",
    label: "Doanh thu",
    to: "/admin/revenue",
    icon: BarChart3,
  },
  { label: "Yêu cầu rút tiền", to: "/admin/withdrawals", icon: ReceiptText },
];

export function AdminLayout() {
  const { user, logout } = useStore();
  const navigate = useNavigate();
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    localStorage.getItem("bluebook-admin-theme") === "dark" ? "dark" : "light",
  );
  const sidebarRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const mainAnchorRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const initial = user?.name?.trim().charAt(0).toUpperCase() || "B";
  const toggleTheme = () =>
    setTheme((current) => {
      const next = current === "light" ? "dark" : "light";
      localStorage.setItem("bluebook-admin-theme", next);
      return next;
    });

  return (
    <div className="bo-shell" data-admin-theme={theme}>
      <aside ref={sidebarRef} className="bo-sidebar">
        <div className="bo-brand">
          <div className="bo-brand-mark">
            <span>B</span>
          </div>
          <div>
            <b>BLUEBOOK</b>
            <span>BACK OFFICE</span>
          </div>
        </div>
        <div className="bo-sidebar-scroll-region">
          <nav id="bo-sidebar-navigation" ref={navRef}>
            {nav.map((item) => (
              <div key={item.to}>
                {item.group && <small>{item.group}</small>}
                <NavLink end={item.end} to={item.to}>
                  <item.icon />
                  <span>{item.label}</span>
                  <i />
                </NavLink>
              </div>
            ))}
          </nav>
        </div>
        <OverlayScrollbar
          scrollRef={navRef}
          anchorRef={sidebarRef}
          thumbHeight={80}
          label="Cuộn menu quản trị"
          alwaysVisible
        />
        <div className="bo-sidebar-foot">
          <button className="bo-sidebar-utility" onClick={() => navigate("/")}>
            <ShoppingBag />
            Xem cửa hàng
          </button>
          <button
            className="bo-sidebar-utility bo-sidebar-logout"
            onClick={async () => {
              await logout();
              navigate("/");
            }}
          >
            <LogOut />
            Đăng xuất
          </button>
        </div>
      </aside>
      <div ref={mainAnchorRef} className="bo-main-scroll-region">
        <main id="bo-admin-content" ref={mainRef} className="bo-main">
          <div className="bo-topbar">
            <div>
              <span className="bo-live-dot" />
              Hệ thống đang hoạt động
            </div>
            <div className="bo-topbar-actions">
              <button
                className="bo-theme-toggle"
                type="button"
                aria-label={
                  theme === "light" ? "Bật giao diện tối" : "Bật giao diện sáng"
                }
                title={theme === "light" ? "Giao diện tối" : "Giao diện sáng"}
                onClick={toggleTheme}
              >
                {theme === "light" ? <Moon /> : <Sun />}
              </button>
              <div className="bo-admin-summary">
                <span>
                  <b>{user?.name}</b>
                  <small>{user?.email}</small>
                </span>
                <div className="bo-admin-avatar">
                  {user?.avatarUrl ? (
                    <img src={user.avatarUrl} alt="" />
                  ) : (
                    initial
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="bo-content">
            <Outlet />
          </div>
        </main>
        <OverlayScrollbar
          scrollRef={mainRef}
          anchorRef={mainAnchorRef}
          thumbHeight={92}
          label="Cuộn nội dung quản trị"
        />
      </div>
    </div>
  );
}
