import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useStore } from '../../features/store/StoreContext';
import { api } from '../../services/api';

const icons = '/bluebook/version-a/account';
const sections = [
  ['/account/profile', 'Thông tin cá nhân', 'profile'],
  ['/orders', 'Đơn hàng của tôi', 'orders'],
  ['/account/addresses', 'Sổ địa chỉ', 'address'],
  ['/account/membership', 'Hạng thành viên', 'membership'],
  ['/account/vouchers', 'Ví voucher', 'voucher'],
  ['/account/refunds', 'Ví hoàn tiền', 'refund'],
  ['/account/security', 'Bảo mật', 'security'],
] as const;

function AccountNavIcon({ name }: { name: string }) {
  return <span className="account-panel-icon" aria-hidden="true" style={{ maskImage: `url('${icons}/${name}.svg')` }}/>;
}

export function AccountLayout() {
  const { user, logout } = useStore();
  const navigate = useNavigate();
  const [tier, setTier] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let active = true;
    api.vipMembership().then(membership => {
      if (active) setTier(membership.currentTier.name);
    }).catch(() => {
      if (active) setTier('');
    });
    return () => { active = false; };
  }, [userId]);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate('/');
    } finally {
      setSigningOut(false);
    }
  };

  return <main className="customer-page account-page">
    <div className="account-customer-shell">
      <aside className="account-menu-panel">
        <div className="account-panel-reader">
          <div>
            <span className="account-panel-avatar" aria-hidden="true">
              {user?.avatarUrl ? <img src={user.avatarUrl} alt=""/> : (Array.from(user?.name.trim() || '')[0]?.toLocaleUpperCase('vi') || '•')}
            </span>
            {tier && <span className="account-panel-tier">{tier}</span>}
          </div>
          <strong>{user?.name}</strong>
          <img className="account-panel-orange" src={`${icons}/orange.svg`} alt=""/>
        </div>
        <nav className="account-panel-links" aria-label="Tài khoản">
          {sections.map(([to, label, icon]) => <NavLink key={to} to={to}>
            <AccountNavIcon name={icon}/>
            <span>{label}</span>
          </NavLink>)}
        </nav>
        <div className="account-panel-footer">
          <button type="button" disabled={signingOut} onClick={() => void signOut()}>
            <AccountNavIcon name="logout"/>
            {signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
          </button>
        </div>
      </aside>
      <section className="account-main-panel"><Outlet/></section>
    </div>
  </main>;
}
