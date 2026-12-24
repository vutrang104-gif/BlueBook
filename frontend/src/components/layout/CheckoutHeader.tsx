import { Link } from 'react-router-dom';

export function CheckoutHeader({ complete }: { complete: boolean }) {
  return <header className="checkout-progress-header">
    <Link className="editorial-footer-brand" to="/">
      <img src="/bluebook/version-a/account/mascot.png" width="48" height="48" alt=""/>bluebook
    </Link>
    <ol aria-label="Tiến độ đặt hàng">
      {['Giỏ hàng', 'Đặt hàng', 'Hoàn tất'].map((label, index) =>
        <li key={label} aria-current={index === (complete ? 2 : 1) ? 'step' : undefined} data-passed={index < (complete ? 2 : 1) || undefined}>
          <span aria-hidden="true">{index + 1}</span>{index === 2 ? <>
            <b className="checkout-final-complete">{label}</b>
            <b className="checkout-final-confirm">Xác nhận</b>
            <b className="checkout-final-payment">Thanh toán</b>
          </> : label}
        </li>,
      )}
    </ol>
    <Link className="checkout-progress-return" to={complete ? '/' : '/cart'}>{complete ? 'Về cửa hàng →' : '← Sửa giỏ hàng'}</Link>
  </header>;
}
