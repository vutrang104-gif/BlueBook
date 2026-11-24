import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminApp } from './admin/AdminApp';
import { SiteLayout } from './components/layout/SiteLayout';
import { useStore } from './features/store/StoreContext';
import { BookDetailPage } from './pages/BookDetailPage';
import { BooksPage } from './pages/BooksPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { OrdersPage } from './pages/OrdersPage';
import { AccountLayout } from './pages/account/AccountLayout';
import { AddressesPage } from './pages/account/AddressesPage';
import { ProfilePage } from './pages/account/ProfilePage';
import { SecurityPage } from './pages/account/SecurityPage';
import { VouchersPage } from './pages/account/VouchersPage';
import { MembershipPage } from './pages/account/MembershipPage';
import { RefundsPage } from './pages/account/RefundsPage';
import { PaymentReturnPage } from './pages/PaymentReturnPage';
import { OrderSuccessPage } from './pages/OrderSuccessPage';
import { NotificationsPage } from './features/notifications/Notifications';
import { RewardsPage } from './pages/RewardsPage';
import type { ReactNode } from 'react';

function SignedInRoute({ children, customerOnly = false }: { children: ReactNode; customerOnly?: boolean }) {
  const { user, authReady, setLoginOpen } = useStore();
  if (!authReady) return <main className="customer-page"><div className="wrap notice">Đang kiểm tra phiên đăng nhập…</div></main>;
  if (!user) return <main className="customer-page"><section className="empty-page-state wrap"><h1>Đăng nhập để tiếp tục</h1><p>Khu vực này dành cho khách hàng BlueBook.</p><button className="primary-button" onClick={() => setLoginOpen(true)}>Đăng nhập</button></section></main>;
  if (customerOnly && user.role !== 'customer') return <Navigate to="/admin" replace/>;
  return children;
}

function CustomerRoute({ children }: { children: ReactNode }) {
  return <SignedInRoute customerOnly>{children}</SignedInRoute>;
}

function AdminRoute() {
  const { user, authReady } = useStore();
  if (!authReady) return <div className="notice">Đang kiểm tra phiên…</div>;
  if (!user) return <Navigate to="/" replace/>;
  if (user.role !== 'admin') return <Navigate to="/account/profile" replace/>;
  return <AdminApp/>;
}

export default function App() {
  return <Routes>
    <Route path="/admin/*" element={<AdminRoute/>}/>
    <Route element={<SiteLayout/>}>
      <Route path="/" element={<HomePage/>}/>
      <Route path="/books" element={<BooksPage/>}/>
      <Route path="/books/:id" element={<BookDetailPage/>}/>
      <Route path="/notifications" element={<CustomerRoute><NotificationsPage/></CustomerRoute>}/>
      <Route path="/rewards" element={<SignedInRoute><RewardsPage/></SignedInRoute>}/>
      <Route path="/cart" element={<CustomerRoute><CartPage/></CustomerRoute>}/>
      <Route path="/checkout" element={<CustomerRoute><CheckoutPage/></CustomerRoute>}/>
      <Route element={<CustomerRoute><AccountLayout/></CustomerRoute>}><Route path="/orders" element={<OrdersPage/>}/></Route>
      <Route path="/payment/return" element={<CustomerRoute><PaymentReturnPage/></CustomerRoute>}/>
      <Route path="/payment/cancel" element={<CustomerRoute><PaymentReturnPage/></CustomerRoute>}/>
      <Route path="/order/success" element={<CustomerRoute><OrderSuccessPage/></CustomerRoute>}/>
      <Route path="/account" element={<CustomerRoute><AccountLayout/></CustomerRoute>}>
        <Route index element={<Navigate to="profile" replace/>}/>
        <Route path="profile" element={<ProfilePage/>}/>
        <Route path="addresses" element={<AddressesPage/>}/>
        <Route path="security" element={<SecurityPage/>}/>
        <Route path="vouchers" element={<VouchersPage/>}/>
        <Route path="membership" element={<MembershipPage/>}/>
        <Route path="refunds" element={<RefundsPage/>}/>
      </Route>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Route>
  </Routes>;
}
