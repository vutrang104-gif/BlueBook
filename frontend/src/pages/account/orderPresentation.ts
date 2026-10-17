import type { Order } from "../../types/app";

export const money = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});
export const labels: Record<Order["status"], string> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Đã từ chối",
  completed: "Hoàn tất",
  cancelled: "Đã hủy",
};
/** View semantics only: order, payment and cancellation remain separate dimensions. */
export const orderTone = { pending: 'warning', approved: 'info', rejected: 'danger', completed: 'success', cancelled: 'neutral' } as const;
export const cancellationLabels = { pending: 'Đang chờ xét duyệt', approved: 'Đã chấp nhận', rejected: 'Đã từ chối' } as const;
export const requestTone: Record<string, 'warning' | 'success' | 'danger' | 'neutral'> = { pending: 'warning', approved: 'success', completed: 'success', rejected: 'danger' };
export const orderCode = (id: number) => `#${String(id).padStart(4, "0")}`;
export const orderDate = (value: string) =>
  new Date(value).toLocaleString("vi-VN");
export const shippingAddress = (order: Order) =>
  [
    order.shipping_address_line,
    order.shipping_ward,
    order.shipping_district,
    order.shipping_province,
  ]
    .filter(Boolean)
    .join(", ") || order.address;
