import { Action } from "../../components/Action";
import { ShieldCheck, Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../../services/api";
import type { AccountProfile } from "../../types/app";
import { AccountModal } from './AccountModal';

export function SecurityPage() {
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    api
      .accountProfile()
      .then(setProfile)
      .catch((reason) =>
        setError(
          reason instanceof Error ? reason.message : "Không tải được tài khoản",
        ),
      );
  }, []);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (form.next !== form.confirm)
      return setError("Mật khẩu xác nhận không khớp");
    setBusy(true);
    try {
      await api.changePassword(form.current, form.next);
      setForm({ current: "", next: "", confirm: "" });
      setMessage("Đã đổi mật khẩu thành công.");
      setEditing(false);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Không thể đổi mật khẩu",
      );
    } finally {
      setBusy(false);
    }
  };
  if (!profile)
    return (
      <div className="notice">{error || "Đang tải thông tin bảo mật…"}</div>
    );
  return (
    <div className="security-page">
      <div className="account-section-heading">
        <h2>Bảo mật</h2>
        <p>Cập nhật mật khẩu để bảo vệ tài khoản BlueBook của bạn.</p>
      </div>
      {message && <div className="form-success" role="status">{message}</div>}
      {profile?.authProvider === "google" ? (
        <div className="provider-note">
          <ShieldCheck />
          <div>
            <b>Tài khoản được bảo vệ bởi Google</b>
            <p>
              Bạn đăng nhập bằng Google nên không có mật khẩu cục bộ tại
              BlueBook.
            </p>
          </div>
        </div>
      ) : (
        <><div className="security-settings-row"><div><h3>Mật khẩu đăng nhập</h3><p>Đổi mật khẩu để bảo vệ tài khoản của bạn.</p></div><Action variant="secondary" onClick={()=>{setEditing(true);setError('');setVisible({});}}>Đổi mật khẩu</Action></div>{editing && <AccountModal title="Đổi mật khẩu" busy={busy} width={760} onClose={()=>{setEditing(false);setForm({current:'',next:'',confirm:''});setError('');}}><div className="security-grid">
          <form className="account-form security-form" aria-describedby={error ? "security-error" : undefined} onSubmit={submit}>
            <div className="security-form-heading">
              <span className="account-label">MẬT KHẨU ĐĂNG NHẬP</span>
              <h3>Đổi mật khẩu</h3>
              <p>Nhập mật khẩu hiện tại và tạo mật khẩu mới cho tài khoản.</p>
            </div>
            <label>
              <span>Mật khẩu hiện tại</span>
              <span className="password-input-wrap">
                <input data-control="" data-density="comfortable"
                  autoComplete="current-password"
                  aria-label="Mật khẩu hiện tại"
                  required
                  type={visible.current ? "text" : "password"}
                  value={form.current}
                  onChange={(event) =>
                    setForm({ ...form, current: event.target.value })
                  }
                />
                <button
                  className="password-toggle"
                  type="button"
                  aria-label={visible.current ? "Ẩn mật khẩu hiện tại" : "Hiện mật khẩu hiện tại"} aria-pressed={!!visible.current}
                  onClick={() =>
                    setVisible({ ...visible, current: !visible.current })
                  }
                >
                  {visible.current ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
            </label>
            <label>
              <span>Mật khẩu mới</span>
              <span className="password-input-wrap">
                <input data-control="" data-density="comfortable"
                  autoComplete="new-password"
                  aria-label="Mật khẩu mới"
                  aria-describedby="security-password-help"
                  required
                  type={visible.next ? "text" : "password"}
                  minLength={6}
                  maxLength={72}
                  value={form.next}
                  onChange={(event) =>
                    setForm({ ...form, next: event.target.value })
                  }
                />
                <button
                  className="password-toggle"
                  type="button"
                  aria-label={visible.next ? "Ẩn mật khẩu mới" : "Hiện mật khẩu mới"} aria-pressed={!!visible.next}
                  onClick={() =>
                    setVisible({ ...visible, next: !visible.next })
                  }
                >
                  {visible.next ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
              <small id="security-password-help">Gồm chữ hoa, chữ thường, số và ký tự đặc biệt.</small>
            </label>
            <label>
              <span>Xác nhận mật khẩu mới</span>
              <span className="password-input-wrap">
                <input data-control="" data-density="comfortable"
                  autoComplete="new-password"
                  aria-label="Xác nhận mật khẩu mới"
                  aria-invalid={error === "Mật khẩu xác nhận không khớp" || undefined}
                  aria-describedby={error === "Mật khẩu xác nhận không khớp" ? "security-error" : undefined}
                  required
                  type={visible.confirm ? "text" : "password"}
                  value={form.confirm}
                  onChange={(event) =>
                    setForm({ ...form, confirm: event.target.value })
                  }
                />
                <button
                  className="password-toggle"
                  type="button"
                  aria-label={visible.confirm ? "Ẩn mật khẩu xác nhận" : "Hiện mật khẩu xác nhận"} aria-pressed={!!visible.confirm}
                  onClick={() =>
                    setVisible({ ...visible, confirm: !visible.confirm })
                  }
                >
                  {visible.confirm ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
            </label>
            {error && <div id="security-error" data-field-error="" className="form-error" role="alert">{error}</div>}
            {message && <div className="form-success" role="status">{message}</div>}
            <div className="security-form-actions">
              <Action type="submit" className="primary-button" loading={busy} loadingLabel="Đang cập nhật...">Cập nhật mật khẩu</Action>
            </div>
          </form>
          <aside className="security-guidance">
            <div className="security-lock-art" aria-hidden="true">
              <img src="/account-assets/imgLockHalo.svg" alt="" />
              <i className="lock-body" />
              <i className="lock-left" />
              <i className="lock-right" />
              <i className="lock-top" />
              <img
                className="lock-keyhole"
                src="/account-assets/imgLockKeyhole.svg"
                alt=""
              />
            </div>
            <span className="security-protection">Bảo vệ bằng mật khẩu</span>
            <h3>Tạo mật khẩu mạnh</h3>
            <p>Mật khẩu càng khó đoán, tài khoản của bạn càng an toàn.</p>
            <span className="account-label">MẬT KHẨU NÊN CÓ</span>
            <ul>
              <li>
                <img src="/account-assets/imgCheckCircle.svg" alt="" />
                6–72 ký tự
              </li>
              <li>
                <img src="/account-assets/imgCheckCircle.svg" alt="" />
                Chữ hoa và chữ thường
              </li>
              <li>
                <img src="/account-assets/imgCheckCircle.svg" alt="" />
                Ít nhất một chữ số
              </li>
              <li>
                <img src="/account-assets/imgCheckCircle.svg" alt="" />
                Ít nhất một ký tự đặc biệt
              </li>
            </ul>
          </aside>
        </div></AccountModal>}</>
      )}
    </div>
  );
}
