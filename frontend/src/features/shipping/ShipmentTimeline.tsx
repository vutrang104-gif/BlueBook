import { CheckCircle2, Clock3, Truck } from 'lucide-react';
import type { Shipment } from '../../types/shipping';
import { orderedShippingEvents, shippingDate, shippingExplanation, shippingLabels, shippingTone } from './shippingPresentation';

export function ShipmentTimeline({ shipment }: { shipment: Shipment }) {
  const explanation = shippingExplanation(shipment.status);
  return <>
    <dl className="shipment-facts">
      <div><dt>Đơn vị vận chuyển</dt><dd>{shipment.provider === 'standalone-mock' || shipment.provider === 'mock' ? 'Mock Shipping' : shipment.provider}</dd></div>
      <div><dt>Mã vận đơn</dt><dd className="shipment-tracking">{shipment.trackingCode}</dd></div>
      <div><dt>Trạng thái hiện tại</dt><dd><span className="shipment-status" data-tone={shippingTone(shipment.status)}>{shippingLabels[shipment.status]}</span></dd></div>
    </dl>
    {explanation && <p className="shipment-explanation" data-tone={shippingTone(shipment.status)}>{explanation}</p>}
    <ol className="shipment-timeline" aria-label="Lịch sử vận chuyển">
      {orderedShippingEvents(shipment).map(event => {
        const validDate = Number.isFinite(Date.parse(event.occurredAt));
        const Icon = event.status === 'DELIVERED' ? CheckCircle2 : event.status === 'CREATED' ? Clock3 : Truck;
        return <li key={`${event.occurredAt}:${event.index}`} data-tone={shippingTone(event.status)}>
          <span className="shipment-event-icon"><Icon size={17} aria-hidden="true" /></span>
          <div><strong>{shippingLabels[event.status]}</strong><time dateTime={validDate ? event.occurredAt : undefined}>{shippingDate(event.occurredAt)}</time>
            {event.description && <p>{event.description}</p>}</div>
        </li>;
      })}
    </ol>
    {shipment.events.length === 0 && <p className="shipment-muted">Chưa có mốc vận chuyển được ghi nhận.</p>}
  </>;
}
