import { BadRequestException } from '@nestjs/common';

export const SHIPPING_STATUSES = [
  'CREATED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY',
  'DELIVERED', 'DELIVERY_FAILED', 'RETURNED',
] as const;
export type ShippingStatus = typeof SHIPPING_STATUSES[number];

export const SHIPPING_TRANSITIONS: Record<ShippingStatus, readonly ShippingStatus[]> = {
  CREATED: ['PICKED_UP'],
  PICKED_UP: ['IN_TRANSIT'],
  IN_TRANSIT: ['OUT_FOR_DELIVERY'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'DELIVERY_FAILED'],
  DELIVERY_FAILED: ['OUT_FOR_DELIVERY', 'RETURNED'],
  DELIVERED: [],
  RETURNED: [],
};

export function assertShippingTransition(from: ShippingStatus, to: ShippingStatus) {
  if (!SHIPPING_TRANSITIONS[from]?.includes(to)) {
    throw new BadRequestException({ code: 'INVALID_SHIPPING_TRANSITION', message: `Cannot transition shipment from ${from} to ${to}` });
  }
}
