import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShipmentTimeline } from '../../features/shipping/ShipmentTimeline';
import { shippingLabels, shippingProviderLabel } from '../../features/shipping/shippingPresentation';
import type { ShipmentReadState } from '../../features/shipping/useOrderShipment';
import type { Order } from '../../types/app';
import type { ShippingStatus } from '../../types/shipping';

const titles: Record<ShippingStatus, string> = {
  CREATED: 'Đã tạo vận đơn',
  PICKED_UP: 'Đã bàn giao cho đơn vị vận chuyển',
  IN_TRANSIT: 'Đang vận chuyển',
  OUT_FOR_DELIVERY: 'Đang giao hàng',
  DELIVERED: 'Đã giao',
  DELIVERY_FAILED: 'Giao chưa thành công',
  RETURNED: 'Đã hoàn hàng',
};

const stages = ['Tạo vận đơn', 'Đã lấy hàng', 'Vận chuyển', 'Đang giao'];
const timestamp = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });

export function CustomerShipmentStatus({ order, state, refresh }: { order: Order; state: ShipmentReadState; refresh: () => Promise<void> }) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const shipment = state.shipment;
  const status = shipment?.status;
  const terminal = order.status === 'cancelled' || order.status === 'rejected';
  const warning = terminal || !!state.error || status === 'DELIVERY_FAILED' || status === 'RETURNED';
  const progress = status === 'IN_TRANSIT' || status === 'DELIVERED' || status === 'DELIVERY_FAILED';
  const lastEvent = shipment?.events[shipment.events.length - 1];
  const date = lastEvent ? new Date(lastEvent.occurredAt) : undefined;
  const eventTime = date && Number.isFinite(date.getTime()) ? timestamp.format(date) : '';
  const title = terminal ? (order.status === 'cancelled' ? 'Đã hủy đơn' : 'Đơn bị từ chối')
    : state.error ? 'Chưa tải được vận đơn' : status ? titles[status] : state.kind === 'loading' ? 'Đang tải vận đơn…'
      : order.status === 'completed' ? 'Đơn hàng đã hoàn tất' : order.status === 'pending' ? 'Đang chờ xác nhận' : 'Đang chuẩn bị';
  const cancelledReason = [...(order.status_history ?? [])].reverse().find(event => event.to_status === order.status && event.reason)?.reason || order.cancel_reason;
  const quantity = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return <section className="customer-shipment" aria-label="Vận chuyển" aria-busy={state.kind === 'loading'}>
    <div className="customer-shipment-banner" data-warning={warning || undefined}>
      <div className="customer-shipment-heading">
        <h2 className="shipment-status">{title}</h2>
        {shipment && !terminal && <strong>{shippingProviderLabel(shipment.provider)} · {shipment.trackingCode}</strong>}
      </div>
      {terminal ? <><p>{cancelledReason || 'Đơn hàng đã kết thúc xử lý.'}</p><Link to="/account/refunds?tab=history">Kiểm tra hoàn tiền và Bluk →</Link></>
        : state.error ? <><p role="alert">{state.error}</p><button onClick={() => void refresh()}>Thử lại →</button></>
        : state.kind === 'loading' ? <p role="status">Đang tải thông tin vận chuyển…</p>
        : !shipment ? <><p>{order.status === 'approved' ? `Bluebook đang chuẩn bị ${quantity} cuốn sách.` : order.status === 'pending' ? 'Bluebook đang chờ xác nhận đơn hàng của bạn.' : 'Chưa có thông tin vận đơn cho đơn này.'}</p><button onClick={() => void refresh()}>{order.status === 'approved' ? 'Chờ tạo vận đơn · Cập nhật' : 'Cập nhật trạng thái'} →</button></>
        : progress ? <ol className="customer-shipment-progress" aria-label="Tiến trình vận chuyển">
          {stages.map((label, index) => <li key={label} data-stage={index < 3 || status === 'DELIVERED' ? 'done' : status === 'DELIVERY_FAILED' ? 'failed' : 'future'}>
            <span aria-hidden="true">{index === 3 && status === 'DELIVERY_FAILED' ? '×' : ''}</span>
            {index === 3 && status === 'DELIVERED' ? 'Đã giao' : index === 3 && status === 'DELIVERY_FAILED' ? 'Giao thất bại' : label}
          </li>)}
        </ol> : <>
          <p>{status === 'RETURNED' ? 'Kiện sách đã được chuyển về Bluebook.' : shippingLabels[shipment.status]}</p>
          {status === 'RETURNED' ? order.refund && <Link to="/account/refunds?tab=history">Xem tình trạng hoàn tiền →</Link>
            : <strong>{status === 'PICKED_UP' ? 'Đã lấy hàng' : status === 'OUT_FOR_DELIVERY' ? 'Đang giao đến địa chỉ của bạn' : shippingLabels[shipment.status]}{eventTime && ` · ${eventTime}`}</strong>}
        </>}
    </div>
    {shipment && <div className="customer-shipment-history">
      <button onClick={() => setHistoryOpen(value => !value)} aria-expanded={historyOpen}>{eventTime && `Cập nhật ${eventTime} · `}{historyOpen ? 'Thu gọn hành trình' : 'Xem hành trình'} →</button>
      <button onClick={() => void refresh()}>Cập nhật trạng thái</button>
      {historyOpen && <div className="order-shipping" data-context="customer"><ShipmentTimeline shipment={shipment}/></div>}
    </div>}
  </section>;
}
