import { Action } from "../components/Action";
import { orderTone } from "./account/orderPresentation";
import { PackageCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api } from "../services/api";
import type { Order } from "../types/app";
import { AccountModal } from "./account/AccountModal";
import { AccountReviews } from "./account/AccountReviews";
import { OrderDetailView } from "./account/OrderDetailView";
import {
  money,
  labels,
  orderCode,
  orderDate,
} from "./account/orderPresentation";

const orderFilters = [
  { value: "all", label: "Tất cả", statuses: [] },
  { value: "processing", label: "Đang xử lý", statuses: ["pending", "approved"] },
  { value: "completed", label: "Hoàn tất", statuses: ["completed"] },
  { value: "unsuccessful", label: "Không thành công", statuses: ["rejected", "cancelled"] },
] as const;

export function OrdersPage() {
  const location = useLocation();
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

  const openOrder = async (order: Order) => {
    setSelected(order);
    setDetailLoading(true);
    setError("");
    try {
      setSelected(await api.orderDetail(order.id));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Không tải được chi tiết đơn hàng",
      );
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    const id=Number(new URLSearchParams(location.search).get('orderId'));
    if(!Number.isSafeInteger(id)||id<1)return;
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
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể hủy đơn");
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
    } catch (cause) {
      setError((cause as Error).message);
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
  const cancellationModal = cancellationDialog && (
    <AccountModal
      title={
        cancellationDialog === "cancel" ? "Hủy đơn hàng" : "Yêu cầu hủy đơn"
      }
      description={(cancellationOrder||selected) ? `Đơn ${orderCode((cancellationOrder||selected)!.id)}` : undefined}
      busy={cancelling}
      onClose={() => {setCancellationDialog(null);setCancellationOrder(null)}}
      width={500}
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
            disabled={
              cancelling ||
              (cancellationDialog === "request" && !cancellationReason.trim())
            }
            onClick={() =>
              void (cancellationDialog === "cancel"
                ? cancel()
                : requestCancellation())
            }
          >
            Xác nhận
          </Action>
        </>
      }
    >
      {cancellationDialog === "cancel" ? (
        <p>Bạn có chắc muốn hủy đơn đang chờ xử lý này?</p>
      ) : (
        <label className="account-review-comment">
          Lý do yêu cầu hủy
          <textarea data-control="" data-density="comfortable"
            maxLength={500}
            value={cancellationReason}
            onChange={(event) => setCancellationReason(event.target.value)}
          />
        </label>
      )}
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
    </AccountModal>
  );
  const reviewModal = reviewing && (
    <AccountReviews
      order={reviewing}
      initialBookId={reviewingBookId}
      onClose={() => setReviewing(null)}
      onChanged={reviewChanged}
    />
  );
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
        dialogs={
          <>
            {reviewModal}
            {cancellationModal}
          </>
        }
      />
    );
  const activeStatuses: readonly Order["status"][] =
    orderFilters.find((item) => item.value === filter)!.statuses;
  const shown = orders.filter(
    (order) => filter === "all" || activeStatuses.includes(order.status),
  );
  return (
    <div className="orders-page">
      <div className="account-section-heading">
        <h2>Đơn hàng của tôi</h2>
        <p>
          Theo dõi trạng thái đơn, xem chi tiết và đánh giá sản phẩm đã mua.
        </p>
      </div>
      {location.state?.ordered && (
        <div className="form-success">
          Đơn hàng đã được gửi và đang chờ BlueBook xác nhận.
        </div>
      )}
      <div className="account-order-tabs" role="group" aria-label="Lọc trạng thái đơn hàng">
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
      </div>
      {error ? (
        <div className="form-error" role="alert">{error}</div>
      ) : loading ? (
        <div className="notice">Đang tải đơn hàng…</div>
      ) : !shown.length ? (
        <section className="address-empty">
          <PackageCheck />
          <h3>
            {orders.length
              ? "Chưa có đơn hàng trong trạng thái này"
              : "Bạn chưa có đơn hàng nào"}
          </h3>
          <Link data-action="" data-variant="primary" data-density="comfortable" className="primary-button" to="/books">
            Khám phá tủ sách
          </Link>
        </section>
      ) : (
        <div className="order-list">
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
              <article className="order-card" key={order.id}>
                <div className="order-card-code">
                  <b>Đơn {orderCode(order.id)}</b>
                  <small>{orderDate(order.created_at)}</small>
                </div>
                <span className="order-status transaction-status" data-tone={orderTone[order.status]}>
                  {labels[order.status]}
                </span>
                <div className="order-card-books">
                  <div className="order-item-cover">
                    {order.items[0]?.imageUrl ? (
                      <img src={order.items[0].imageUrl} alt="" />
                    ) : (
                      <PackageCheck />
                    )}
                  </div>
                  <div>
                    <b>{order.items[0]?.title || "Đơn sách BlueBook"}</b>
                    <small>
                      {order.items.reduce(
                        (sum, item) => sum + item.quantity,
                        0,
                      )}{" "}
                      sản phẩm
                    </small>
                  </div>
                </div>
                <div className="order-card-total">
                  <small>Tổng thanh toán</small>
                  <strong>{money.format(order.cash_payable ?? order.total)}</strong>
                </div>
                <div className="order-card-actions">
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
                  <Action variant="secondary" density="compact"
                    className="outline-button"
                    onClick={event => {event.stopPropagation();void openOrder(order)}}
                  >
                    Xem chi tiết
                  </Action>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {reviewModal}
      {cancellationModal}
    </div>
  );
}
