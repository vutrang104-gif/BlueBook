import type { Order } from '../../types/app';
import type { Shipment, ShippingStatus } from '../../types/shipping';
import { ApiError } from '../../services/ApiError';

export const shippingLabels: Record<ShippingStatus, string> = {
  CREATED: 'Đã tạo vận đơn',
  PICKED_UP: 'Đơn vị vận chuyển đã nhận hàng',
  IN_TRANSIT: 'Đang vận chuyển',
  OUT_FOR_DELIVERY: 'Đang giao hàng',
  DELIVERED: 'Giao hàng thành công',
  DELIVERY_FAILED: 'Giao hàng chưa thành công',
  RETURNED: 'Đã hoàn hàng',
};
export const shippingProviderLabel = (provider: string) => provider === 'standalone-mock' || provider === 'mock' ? 'Mock Shipping' : provider;
export const shippingTone = (status: ShippingStatus) => status === 'DELIVERED' ? 'success'
  : status === 'DELIVERY_FAILED' || status === 'RETURNED' ? 'warning' : 'info';
export const shippingExplanation = (status: ShippingStatus) => status === 'DELIVERY_FAILED'
  ? 'Lần giao hàng gần nhất chưa thành công. Đơn vị vận chuyển có thể thực hiện giao lại hoặc xử lý hoàn hàng.'
  : status === 'RETURNED' ? 'Đơn hàng đã được đơn vị vận chuyển hoàn về BlueBook.' : '';

const dateTime = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
export function shippingDate(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? dateTime.format(date) : 'Thời gian chưa xác định';
}
export function orderedShippingEvents(shipment: Shipment) {
  // Preserve every occurrence, including delivery retries; keep server order for tied/invalid dates.
  return shipment.events.map((event, index) => ({ ...event, index })).sort((a, b) => {
    const left = Date.parse(a.occurredAt), right = Date.parse(b.occurredAt);
    return Number.isFinite(left) && Number.isFinite(right) ? left - right || a.index - b.index : a.index - b.index;
  });
}
export function shipmentCreateHint(order: Pick<Order, 'status' | 'payment_method' | 'payment'>) {
  if (order.status !== 'approved') return { show: false, disabled: true, reason: '' };
  // Only gate on reliable available payment status. The backend owns all eligibility rules.
  if (order.payment_method === 'payos' && order.payment && order.payment.status !== 'paid') {
    return { show: true, disabled: true, reason: 'Đơn cần thanh toán thành công trước khi tạo vận đơn' };
  }
  return { show: true, disabled: false, reason: '' };
}
export function shippingReadFailure(error: unknown): { kind: 'empty' | 'orderMissing' | 'unauthorized' | 'unavailable'; message: string } {
  if (error instanceof ApiError && error.status === 404) {
    // This is the existing backend distinction; a foreign/missing order is not an empty shipment.
    if (error.message === 'Shipment not found') return { kind: 'empty', message: '' };
    return { kind: 'orderMissing', message: 'Không tìm thấy đơn hàng hoặc bạn không có quyền xem thông tin vận chuyển.' };
  }
  if (error instanceof ApiError && [401, 403].includes(error.status)) return { kind: 'unauthorized', message: 'Phiên đăng nhập không còn hợp lệ hoặc bạn không có quyền xem. Vui lòng đăng nhập lại.' };
  return { kind: 'unavailable', message: 'Chưa tải được thông tin vận chuyển. Vui lòng thử cập nhật lại.' };
}
export function shippingCreateFailure(error: unknown) {
  if (error instanceof ApiError && error.status === 400) return 'Chưa thể tạo vận đơn: đơn cần được duyệt, có địa chỉ giao hàng đầy đủ và đáp ứng điều kiện thanh toán. Vui lòng kiểm tra lại đơn hàng.';
  if (error instanceof ApiError && error.status === 409) return 'Vận đơn hoặc mã theo dõi đã tồn tại. Hãy cập nhật trạng thái để kiểm tra lại.';
  if (error instanceof ApiError && error.status === 404) return 'Không tìm thấy đơn hàng để tạo vận đơn.';
  if (error instanceof ApiError && [401, 403].includes(error.status)) return 'Bạn cần phiên đăng nhập quản trị hợp lệ để tạo vận đơn.';
  return 'Chưa thể tạo vận đơn do dịch vụ vận chuyển tạm thời không khả dụng. Vui lòng thử lại sau.';
}
