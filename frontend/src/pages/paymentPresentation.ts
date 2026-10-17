import type { Order, PaymentSummary } from '../types/app';
import { labels } from './account/orderPresentation';

type PaymentState = { orderStatus: Order['status']; payment: PaymentSummary | null } | null;
type Result = { kind: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral'; title: string; description: string };

/** Presentation of existing API facts; never controls polling, retry or transactions. */
export function paymentPresentation(id: number, state: PaymentState, error: string, cancelReturn: boolean): Result {
  if (!id) return { kind: 'missing', tone: 'warning', title: 'Không xác định được đơn hàng', description: 'Liên kết không có mã đơn hợp lệ. Mở danh sách đơn hàng để kiểm tra giao dịch của bạn.' };
  if (!state) return error
    ? { kind: 'unavailable', tone: 'danger', title: 'Không thể kiểm tra thanh toán', description: 'Chưa lấy được thông tin giao dịch. Bạn có thể kiểm tra lại từ danh sách đơn hàng.' }
    : { kind: 'loading', tone: 'info', title: 'Đang tải thông tin thanh toán…', description: `Đang lấy trạng thái của đơn hàng #${id}.` };
  const status = state.payment?.status;
  if (status === 'paid') return {
    kind: 'paid', tone: 'success', title: ['cancelled', 'rejected'].includes(state.orderStatus) ? 'Đã ghi nhận thanh toán' : 'Thanh toán thành công',
    description: `Đơn hàng #${id}: ${labels[state.orderStatus]}. ${['cancelled', 'rejected'].includes(state.orderStatus) ? 'Xem chi tiết đơn để kiểm tra thông tin hoàn tiền.' : 'Xem đơn hàng để theo dõi quá trình xử lý.'}`,
  };
  if (state.orderStatus === 'cancelled') return { kind: 'cancelled', tone: 'neutral', title: 'Đơn hàng đã hủy', description: 'Đơn hàng không tiếp tục được xử lý. Xem chi tiết để kiểm tra thanh toán và số dư được hoàn, nếu có.' };
  if (state.orderStatus === 'rejected') return { kind: 'rejected', tone: 'danger', title: 'Đơn hàng đã bị từ chối', description: 'Xem chi tiết đơn để biết lý do và thông tin thanh toán.' };
  if (status === 'failed') return { kind: 'failed', tone: 'danger', title: 'Thanh toán không thành công', description: 'Xem đơn hàng để kiểm tra trạng thái và sử dụng thao tác thanh toán lại nếu còn khả dụng.' };
  if (status === 'expired') return { kind: 'expired', tone: 'warning', title: 'Thanh toán đã hết hạn', description: 'Xem đơn hàng để kiểm tra các thao tác thanh toán hiện còn khả dụng.' };
  if (status === 'cancelled') return { kind: 'payment-cancelled', tone: 'neutral', title: 'Thanh toán đã bị hủy', description: 'Trạng thái thanh toán khác với trạng thái đơn hàng. Xem đơn để kiểm tra bước tiếp theo.' };
  if (status === 'unpaid') return { kind: 'unpaid', tone: 'info', title: 'Đơn hàng chưa thanh toán', description: 'Kiểm tra phương thức và hướng dẫn thanh toán trong chi tiết đơn hàng.' };
  if (status === 'pending') return cancelReturn
    ? { kind: 'stopped', tone: 'warning', title: 'Bạn đã dừng thanh toán', description: 'Giao dịch chưa được xác nhận đã thanh toán. Kiểm tra trạng thái mới nhất trong đơn hàng.' }
    : { kind: 'pending', tone: 'info', title: 'Đang xác nhận thanh toán…', description: `Đơn hàng #${id} đang chờ kết quả thanh toán. Trang sẽ cập nhật khi nhận được trạng thái mới.` };
  return { kind: 'no-record', tone: 'neutral', title: 'Chưa có thông tin thanh toán', description: 'Đã tìm thấy đơn hàng nhưng chưa có bản ghi thanh toán. Xem chi tiết đơn để kiểm tra.' };
}
