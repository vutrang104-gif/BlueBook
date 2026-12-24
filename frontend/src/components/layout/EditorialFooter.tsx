import { Link } from 'react-router-dom';

const links = [
  ['Khám phá', [['Sách mới', '/new'], ['Bán chạy', '/bestselling'], ['Bộ sưu tập', '/collections/weekend'], ['Combo sách', '/combos']]],
  ['Tài khoản', [['Sách đã lưu', '/saved'], ['Giỏ hàng', '/cart'], ['Đơn hàng', '/orders']]],
  ['Bluebook', [['Về Bluebook', '/about'], ['Tất cả sách', '/books'], ['Quà mỗi ngày', '/rewards']]],
] as const;

export function EditorialFooter() {
  return <footer className="editorial-footer">
    <div className="editorial-footer-content">
      <div>
        <Link className="editorial-footer-brand" to="/">
          <img src="/bluebook/version-a/account/mascot.png" width="48" height="48" alt=""/>bluebook
        </Link>
        <p>Nhà sách trực tuyến</p>
      </div>
      {links.map(([label, items]) => <nav key={label} aria-label={label}>
        <h2>{label}</h2>
        {items.map(([text, to]) => <Link key={to} to={to}>{text}</Link>)}
      </nav>)}
      <small>© Bluebook</small>
    </div>
  </footer>;
}
