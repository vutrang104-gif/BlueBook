import { Action } from "../../components/Action";
import { Edit3, Plus, Star, Trash2 } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { AddressForm } from "../../features/addresses/AddressForm";
import { AccountModal } from "./AccountModal";
import { api } from "../../services/api";
import type { Address, AddressInput } from "../../types/app";

const fullAddress = (address: Address) =>
  [address.addressLine, address.ward, address.province]
    .filter(Boolean)
    .join(", ");

export function AddressesPage() {
  const [items, setItems] = useState<Address[]>([]);
  const [editing, setEditing] = useState<Address | null | "new">(null);
  const [deleting, setDeleting] = useState<Address | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = () =>
    api
      .addresses()
      .then(setItems)
      .catch((reason) =>
        setError(
          reason instanceof Error ? reason.message : "Không tải được địa chỉ",
        ),
      )
      .finally(() => setLoading(false));
  useEffect(() => {
    void load();
  }, []);
  const save = async (value: AddressInput) => {
    setBusy(true);
    setError("");
    try {
      if (editing && editing !== "new")
        await api.updateAddress(editing.id, value);
      else await api.createAddress(value);
      setEditing(null);
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Không thể lưu địa chỉ",
      );
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id: number) => {
    setBusy(true);
    try {
      await api.deleteAddress(id);
      setDeleting(null);
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Không thể xóa địa chỉ",
      );
    } finally {
      setBusy(false);
    }
  };
  const makeDefault = async (id: number) => {
    setBusy(true);
    try {
      await api.setDefaultAddress(id);
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Không thể đặt mặc định",
      );
    } finally {
      setBusy(false);
    }
  };
  const sortedItems = [...items].sort(
    (a, b) => Number(b.isDefault) - Number(a.isDefault),
  );
  return (
    <>
      <div className="account-section-heading with-action">
        <div>
          <h2>Sổ địa chỉ</h2>
          <p>Quản lý địa chỉ nhận hàng của bạn.</p>
        </div>
        <Action variant="primary" className="primary-button" onClick={() => setEditing("new")}>
          <Plus />
          Thêm địa chỉ
        </Action>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {loading ? (
        <div className="notice">Đang tải địa chỉ…</div>
      ) : items.length === 0 ? (
        <>
          <span className="address-count">0 địa chỉ đã lưu</span>
          <p className="address-section-label">ĐỊA CHỈ NHẬN HÀNG</p>
          <section className="account-address-empty">
            <div className="address-empty-art" aria-hidden="true">
              <img
                className="empty-pin-halo"
                src="/account-assets/emptyimgPinHalo.svg"
                alt=""
              />
              <img
                className="empty-pin-outer"
                src="/account-assets/emptyimgPinOuter.svg"
                alt=""
              />
              <img
                className="empty-pin-inner"
                src="/account-assets/emptyimgPinInner.svg"
                alt=""
              />
              <span>ĐỊA CHỈ ĐẦU TIÊN</span>
            </div>
            <div>
              <h3>Thêm địa chỉ nhận hàng đầu tiên</h3>
              <p>
                Địa chỉ được dùng khi thanh toán và có thể thay đổi cho từng đơn
                hàng.
              </p>
              <ul>
                <li>Thanh toán nhanh hơn</li>
                <li>Có thể đặt làm mặc định</li>
                <li>Sửa hoặc xóa bất cứ lúc nào</li>
              </ul>
              <Action variant="primary"
                className="primary-button"
                onClick={() => setEditing("new")}
              >
                Thêm địa chỉ đầu tiên
              </Action>
            </div>
          </section>
          <p className="address-privacy">
            Thông tin địa chỉ chỉ được sử dụng cho quá trình giao nhận đơn hàng
            và không hiển thị công khai.
          </p>
        </>
      ) : (
        <>
          <span className="address-count">{items.length} địa chỉ đã lưu</span>
          <div className="address-list">
            {sortedItems.map((address, index) => (
              <Fragment key={address.id}>
                {(index === 0 ||
                  (!address.isDefault && sortedItems[index - 1].isDefault)) && (
                  <p className="address-section-label">
                    {address.isDefault ? "ĐỊA CHỈ MẶC ĐỊNH" : "ĐỊA CHỈ KHÁC"}
                  </p>
                )}
                <article
                  className={address.isDefault ? "default" : ""}
                  key={address.id}
                >
                  {address.isDefault ? (
                    <div className="address-art" aria-hidden="true">
                      <img
                        className="address-circle-one"
                        src="/account-assets/imgDecoCircle1.svg"
                        alt=""
                      />
                      <img
                        className="address-circle-two"
                        src="/account-assets/imgDecoCircle2.svg"
                        alt=""
                      />
                      <img
                        className="address-pin-outer"
                        src="/account-assets/imgPinOuter.svg"
                        alt=""
                      />
                      <img
                        className="address-pin-inner"
                        src="/account-assets/imgPinInner.svg"
                        alt=""
                      />
                    </div>
                  ) : (
                    <div className="address-art" aria-hidden="true">
                      <img
                        className="address-other-halo"
                        src="/account-assets/imgPinHalo.svg"
                        alt=""
                      />
                      <img
                        className="address-other-pin"
                        src="/account-assets/imgPinOuter1.svg"
                        alt=""
                      />
                      <img
                        className="address-other-inner"
                        src="/account-assets/imgPinInner1.svg"
                        alt=""
                      />
                    </div>
                  )}
                  <header>
                    <div>
                      <b>{address.recipientName}</b>
                      <span>{address.phone}</span>
                    </div>
                    {address.isDefault && <i>Mặc định</i>}
                  </header>
                  <p>{fullAddress(address)}</p>
                  {!address.isDefault && !address.note && (
                    <small>Địa chỉ đã lưu trong sổ địa chỉ.</small>
                  )}
                  {address.isDefault && (
                    <aside className="address-delivery-note">
                      <small>GIAO HÀNG</small>
                      <b>Địa chỉ nhận hàng</b>
                      <p>Bạn có thể thay đổi địa chỉ khi đặt đơn.</p>
                    </aside>
                  )}
                  {address.isDefault && (
                    <small>Địa chỉ này sẽ được ưu tiên khi thanh toán.</small>
                  )}
                  {address.note && <small>{address.note}</small>}
                  <footer>
                    <Action variant="secondary" onClick={() => setEditing(address)}>
                      <Edit3 />
                      Sửa
                    </Action>
                    <Action variant="danger"
                      onClick={() => setDeleting(address)}
                      disabled={busy}
                    >
                      <Trash2 />
                      Xóa
                    </Action>
                    {!address.isDefault && (
                      <Action variant="secondary"
                        onClick={() => void makeDefault(address.id)}
                        disabled={busy}
                      >
                        <Star />
                        Đặt mặc định
                      </Action>
                    )}
                  </footer>
                </article>
              </Fragment>
            ))}
          </div>
          <button
            className="address-add-card"
            onClick={() => setEditing("new")}
          >
            <span className="address-add-icon">
              <img src="/account-assets/imgIconCircle.svg" alt="" />
              <i>+</i>
            </span>
            <span>
              <b>Thêm địa chỉ nhận hàng khác</b>
              <small>Lưu thêm địa chỉ để chọn nhanh khi thanh toán.</small>
            </span>
          </button>
        </>
      )}
      {editing && (
        <AccountModal
          title={editing === "new" ? "Thêm địa chỉ mới" : "Sửa địa chỉ"}
          description="Nhập thông tin người nhận và địa chỉ giao hàng."
          busy={busy}
          onClose={() => setEditing(null)}
          footer={
            <>
              <Action variant="secondary"
                className="outline-button"
                disabled={busy}
                onClick={() => setEditing(null)}
              >
                Hủy
              </Action>
              <Action loading={busy} loadingLabel="Đang lưu…" variant="primary"
                form="account-address-form"
                type="submit"
                className="primary-button"
                disabled={busy}
              >
                Lưu địa chỉ
              </Action>
            </>
          }
        >
          <AddressForm density="comfortable"
            formId="account-address-form"
            hideActions
            multilineAddress
            initial={editing === "new" ? null : editing}
            busy={busy}
            onSubmit={save}
            onCancel={() => setEditing(null)}
            extraControl={
              <>
                <p className="account-modal-note">
                  Bạn vẫn có thể chọn địa chỉ khác trong bước thanh toán.
                </p>
                {error && (
                  <div className="form-error" role="alert">
                    {error}
                  </div>
                )}
              </>
            }
          />
        </AccountModal>
      )}
      {deleting && (
        <AccountModal
          title="Xóa địa chỉ"
          description="Bạn có chắc muốn xóa địa chỉ nhận hàng này?"
          width={500}
          busy={busy}
          onClose={() => setDeleting(null)}
          footer={
            <>
              <Action variant="secondary"
                className="outline-button"
                disabled={busy}
                onClick={() => setDeleting(null)}
              >
                Hủy
              </Action>
              <Action loading={busy} loadingLabel="Đang xóa…" variant="danger"
                className="primary-button"
                disabled={busy}
                onClick={() => void remove(deleting.id)}
              >
                Xóa địa chỉ
              </Action>
            </>
          }
        >
          <b>{deleting.recipientName}</b>
          <p>{fullAddress(deleting)}</p>
          {error && <div className="form-error" role="alert">{error}</div>}
        </AccountModal>
      )}
    </>
  );
}
