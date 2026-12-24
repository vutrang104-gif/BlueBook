import { Action } from "../components/Action";
import { useToast } from "../components/Toast";
import { OrderThumbnail } from '../components/books/BookArtwork';
import { orderTone } from "./account/orderPresentation";
import { PackageCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../services/api";
import type { Order } from "../types/app";
import { AccountModal } from "./account/AccountModal";
import { AccountReviews } from "./account/AccountReviews";
import { OrderDetailView } from "./account/OrderDetailView";
import { shippingLabels } from "../features/shipping/shippingPresentation";
import './account/account-orders-version-a.css';
import {
  money,
  labels,
  orderCode,
} from "./account/orderPresentation";

const orderFilters = [
  { value: "all", label: "Tất cả", statuses: [] },
  { value: "processing", label: "Đang xử lý", statuses: ["pending", "approved"] },
  { value: "completed", label: "Hoàn tất", statuses: ["completed"] },
  { value: "unsuccessful", label: "Không thành công", statuses: ["rejected", "cancelled"] },
] as const;

export function OrdersPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [selected, setSelected] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<(typeof orderFilters)[number]["value"]>("all");
  const [cancellationDialog, setCancellationDialog] = useState<
    "cancel" | "request" | null
  >(null);
  const [cancellationReason, setCancellationReason] = useState("");
  const [cancellationOrder,setCancellationOrder]=useState<Order|null>(null);
  const [reviewingBookId, setReviewingBookId] = useState<number>();
  const [reviewing, setReviewing] = useState<Order | null>(null);

  useEffect(() => {
    api
      .myOrders()
      .then(setOrders)
      .catch((reason) =>
        setError(
          reason instanceof Error ? reason.message : "Không tải được đơn hàng",
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  const openOrder = (order: Order) => {
    setSelected(order);
    setError("");
    navigate(`/orders?orderId=${order.id}`);
  };

  useEffect(() => {
    setCancellationDialog(null);
    setCancellationOrder(null);
    setReviewing(null);
    const id=Number(new URLSearchParams(location.search).get('orderId'));
    if(!Number.isSafeInteger(id)||id<1){setSelected(null);setDetailLoading(false);return;}
    let active=true;setDetailLoading(true);
    api.orderDetail(id).then(order=>{if(active){setSelected(order);setError('')}}).catch(cause=>{if(active)setError(cause.message)}).finally(()=>{if(active)setDetailLoading(false)});
    return()=>{active=false};
  },[location.search]);
  const cancel = async () => {
    const target=cancellationOrder||selected;
    if (!target || target.status !== "pending" || cancelling) return;
    setCancelling(true);
    setError("");
    try {
      const updated = await api.cancelOrder(
        target.id,
        "Khách hàng yêu cầu hủy",
      );
      if(selected?.id===updated.id)setSelected(updated);
      setCancellationDialog(null);
      setCancellationOrder(null);
      setOrders((current) =>
        current.map((order) => (order.id === updated.id ? updated : order)),
      );
      toast.success("Đã hủy đơn hàng.");
    } catch (reason) {
      const msg = reason instanceof Error ? reason.message : "Không thể hủy đơn. Vui lòng thử lại.";
      setError(msg);
      toast.error(msg);
    } finally {
      setCancelling(false);
    }
  };
  const retryPayment = async () => {
    if (!selected) return;
    try {
      const payment = await api.retryPayment(selected.id);
      if (payment.checkoutUrl) window.location.assign(payment.checkoutUrl);
    } catch (reason) {
      setError((reason as Error).message);
    }
  };
  const requestCancellation = async () => {
    if (!selected) return;
    const reason = cancellationReason.trim();
    if (!reason || reason.length > 500) return;
    setCancelling(true);
    setError("");
    try {
      await api.requestCancellation(selected.id, reason);
      setSelected(await api.orderDetail(selected.id));
      setCancellationDialog(null);
      toast.success("Đã gửi yêu cầu hủy đơn.");
    } catch (cause) {
      const msg = (cause as Error).message || "Không thể gửi yêu cầu hủy đơn.";
      setError(msg);
      toast.error(msg);
    } finally {
      setCancelling(false);
    }
  };

  const reviewChanged = () => {
    void api
      .myOrders()
      .then(setOrders)
      .catch((reason) => setError((reason as Error).message));
    if (selected)
      void api
        .orderDetail(selected.id)
        .then(setSelected)
        .catch((reason) => setError((reason as Error).message));
  };
  const openReview = (order: Order, bookId?: number) => {
    setReviewingBookId(bookId);
    setReviewing(order);
  };
  const cancellationModal = cancellationDialog === "cancel" && (
    <AccountModal
      title="Hủy đơn hàng"
      description={(cancellationOrder||selected) ? `Đơn ${orderCode((cancellationOrder||selected)!.id)}` : undefined}
      busy={cancelling}
      onClose={() => {setCancellationDialog(null);setCancellationOrder(null)}}
      width={440}
      footer={
        <>
          <Action variant="secondary"
            className="outline-button"
            disabled={cancelling}
            onClick={() => {setCancellationDialog(null);setCancellationOrder(null)}}
          >
            Quay lại
          </Action>
          <Action variant="danger" loading={cancelling} loadingLabel="Đang gửi…"
            className="primary-button"
            disabled={cancelling}
            onClick={() => void cancel()}
          >
            Xác nhận
          </Action>
        </>
      }
    >
      <p className="order-cancel-confirmation">Bạn có chắc muốn hủy đơn đang chờ xử lý này?</p>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
    </AccountModal>
  );
  if (reviewing) return (
    <AccountReviews
      order={reviewing}
      initialBookId={reviewingBookId}
      onClose={() => setReviewing(null)}
      onChanged={reviewChanged}
    />
  );
  if (selected && cancellationDialog === "request") return <section className="version-a-orders">
    <h1>Đơn #{selected.id}</h1>
    <form className="account-version-form-panel" onSubmit={event => { event.preventDefault(); void requestCancellation(); }}>
      <h2>Yêu cầu hủy đơn</h2>
      <p>Vui lòng cho Bluebook biết lý do hủy đơn đã duyệt.</p>
      <label className="account-order-cancellation-reason">Lý do hủy<textarea required maxLength={500} placeholder="Nhập lý do hủy đơn" value={cancellationReason} disabled={cancelling} onChange={event => setCancellationReason(event.target.value)}/></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="account-version-form-actions"><button className="version-a-order-primary" disabled={cancelling || !cancellationReason.trim()}>{cancelling ? 'Đang gửi…' : 'Gửi yêu cầu hủy'}</button>
        <button type="button" disabled={cancelling} onClick={() => {setCancellationDialog(null);setError('')}}>Giữ đơn hàng</button></div>
    </form>
  </section>;
  if (selected)
    return (
      <OrderDetailView
        selected={selected}
        onRefreshOrder={async () => {
          const updated = await api.orderDetail(selected.id);
          setSelected(current => current?.id === updated.id ? updated : current);
          setOrders(current => current.map(order => order.id === updated.id ? updated : order));
        }}
        error={error}
        detailLoading={detailLoading}
        cancelling={cancelling}
        onBack={() => {
          setSelected(null);
          setError("");
          navigate('/orders');
        }}
        onCancel={() => {
          setError("");
          setCancellationDialog("cancel");
        }}
        onRequestCancellation={() => {
          setError("");
          setCancellationReason("");
          setCancellationDialog("request");
        }}
        retryPayment={retryPayment}
        openReview={openReview}
        dialogs={cancellationModal}
      />
    );
  const activeStatuses: readonly Order["status"][] =
    orderFilters.find((item) => item.value === filter)!.statuses;
  const shown = orders.filter(
    (order) => filter === "all" || activeStatuses.includes(order.status),
  );
  return (
    <div className="version-a-orders">
      <h2>Đơn hàng của tôi</h2>
      {location.state?.ordered && (
        <div className="form-success">
          Đơn hàng đã được gửi và đang chờ BlueBook xác nhận.
        </div>
      )}
      {(loading || orders.length > 0) && <div className="account-order-tabs" role="group" aria-label="Lọc trạng thái đơn hàng">
        {orderFilters.map(({ value, label }) => (
          <button
            key={value}
            aria-pressed={filter === value}
            className={filter === value ? "active" : ""}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>}
      {error ? (
        <div className="form-error" role="alert">{error}</div>
      ) : loading || detailLoading ? (
        <div className="notice">Đang tải đơn hàng…</div>
      ) : !shown.length ? (
        <section className="version-a-orders-empty" data-filtered={orders.length > 0}>
          <span className="orders-empty-icon" aria-hidden="true"><PackageCheck size={30}/></span>
          <h3>
            {orders.length
              ? "Chưa có đơn hàng trong trạng thái này"
              : "Bạn chưa có đơn hàng nào."}
          </h3>
          {orders.length ? <button className="commerce-primary" onClick={() => setFilter('all')}>Xem tất cả đơn hàng</button> : <>
            <p>Sau khi đặt sách, bạn có thể xem lại đơn hàng tại đây.</p>
            <Link className="commerce-primary" to="/books">Khám phá sách →</Link>
          </>}
        </section>
      ) : (
        <div className="version-a-orders-list">
          {shown.map((order) => {
            const distinct = Array.from(
              new Map(
                order.items
                  .filter((item) => item.bookId !== null)
                  .map((item) => [item.bookId, item]),
              ).values(),
            );
            const complete =
              distinct.length > 0 && distinct.every((item) => item.review);
            return (
              <article className="version-a-order-item" key={order.id}>
                <header>
                  <b>Đơn #{order.id}</b>
                  <time dateTime={order.created_at}>{new Date(order.created_at).toLocaleDateString('vi-VN')}</time>
                  <span data-tone={orderTone[order.status]}>
                    {order.status === 'approved' && order.shipping_status ? shippingLabels[order.shipping_status] : labels[order.status]}
                  </span>
                </header>
                <div className="version-a-order-products">
                  <div className="version-a-order-covers">
                    {order.items.slice(0, 3).map((entry, index) => <OrderThumbnail key={index} item={entry} fallback={<span><PackageCheck aria-hidden="true"/></span>}/>)}
                  </div>
                  <div>
                    <p>{order.items[0]?.title || "Đơn sách Bluebook"}{order.items.length > 1 ? ` và ${order.items.length - 1} cuốn khác` : ''}</p>
                    <strong>{money.format(order.cash_payable ?? order.total)}</strong>
                  </div>
                <div className="version-a-order-actions">
                  <button className="version-a-order-primary" onClick={() => openOrder(order)}>Xem chi tiết</button>
                  {order.status === "pending" && (
                    <Action variant="danger" density="compact"
                      className="outline-button"
                      onClick={(event) => {
                        event.stopPropagation();setCancellationOrder(order);setError("");
                        setCancellationDialog("cancel");
                      }}
                    >
                      Hủy đơn
                    </Action>
                  )}
                  {order.status === "completed" && (
                    <Action density="compact"
                      className="primary-button"
                      onClick={event => {event.stopPropagation();openReview(order)}}
                    >
                      {complete ? "Xem đánh giá" : "Đánh giá"}
                    </Action>
                  )}
                </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {cancellationModal}
    </div>
  );
}
