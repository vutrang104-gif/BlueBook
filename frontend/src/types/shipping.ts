export type ShippingStatus = 'CREATED' | 'PICKED_UP' | 'IN_TRANSIT' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'DELIVERY_FAILED' | 'RETURNED';

export interface ShippingEvent {
  status: ShippingStatus;
  description: string | null;
  occurredAt: string;
}

export interface Shipment {
  provider: string;
  trackingCode: string;
  status: ShippingStatus;
  createdAt: string;
  updatedAt: string;
  events: ShippingEvent[];
}
