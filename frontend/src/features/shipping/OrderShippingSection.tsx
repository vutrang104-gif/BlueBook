import { useId } from 'react';
import { RefreshCw, Truck } from 'lucide-react';
import { Action } from '../../components/Action';
import type { Order } from '../../types/app';
import { ShipmentTimeline } from './ShipmentTimeline';
import { shipmentCreateHint } from './shippingPresentation';
import { useOrderShipment } from './useOrderShipment';

type Props = {
  order: Order;
  context: 'customer' | 'admin';
  onOrderRefresh?: () => Promise<void>;
  onCreated?: () => void;
};

export function OrderShippingSection({ order, context, onOrderRefresh, onCreated }: Props) {
  const { state, creating, refresh, create } = useOrderShipment(order.id, context, onOrderRefresh, onCreated);
  const headingId = useId(), hintId = useId();
  const hint = shipmentCreateHint(order), loading = state.kind === 'loading';
  const density = context === 'admin' ? 'compact' : 'comfortable';
  return <section className="order-shipping" data-context={context} data-admin-mutation={context === 'admin' ? '' : undefined} aria-labelledby={headingId} aria-busy={loading || creating}>
    <header className="shipment-heading"><div><Truck size={21} aria-hidden="true" /><h2 id={headingId}>Vận chuyển</h2></div>
      <Action data-admin-mutation={context === 'admin' ? '' : undefined} variant="secondary" density={density} loading={loading} loadingLabel="Đang cập nhật…" disabled={creating} onClick={() => void refresh()}>
        <RefreshCw size={15} aria-hidden="true" /> Cập nhật trạng thái
      </Action>
    </header>
    {loading && <p className="shipment-muted" role="status">Đang tải thông tin vận chuyển…</p>}
    {state.kind === 'empty' && <div className="shipment-empty"><p>Đơn hàng chưa có thông tin vận chuyển</p>
      {context === 'customer' && ['pending', 'approved'].includes(order.status) && <p className="shipment-muted">Đơn hàng đang được BlueBook chuẩn bị. Thông tin vận chuyển sẽ xuất hiện sau khi đơn được bàn giao cho đơn vị vận chuyển.</p>}
      {context === 'admin' && hint.show && <>
        <Action data-admin-mutation="" density="compact" loading={creating} loadingLabel="Đang tạo vận đơn…" disabled={hint.disabled} aria-describedby={hint.reason ? hintId : undefined} onClick={() => void create()}>Tạo vận đơn</Action>
        {hint.reason && <p id={hintId} className="shipment-muted">{hint.reason}</p>}
      </>}
    </div>}
    {state.error && <p className="shipment-error" role="alert">{state.error}</p>}
    {state.shipment && <ShipmentTimeline shipment={state.shipment} />}
  </section>;
}
