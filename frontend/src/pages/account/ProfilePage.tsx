import { Action } from "../../components/Action";
import { Camera, Pencil, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AccountModal } from "./AccountModal";
import { useStore } from "../../features/store/StoreContext";
import { api } from "../../services/api";
import type { AccountProfile } from "../../types/app";

export function ProfilePage() {
  const { refreshSession } = useStore();
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File>();
  const [avatarPreview, setAvatarPreview] = useState("");
  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview("");
      return;
    }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    api
      .accountProfile()
      .then((data) => {
        setProfile(data);
        setName(data.name);
      })
      .catch((reason) =>
        setError(
          reason instanceof Error ? reason.message : "Không tải được hồ sơ",
        ),
      );
  }, []);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await api.updateProfile(name.trim());
      setProfile(data);
      await refreshSession();
      setMessage("Đã cập nhật thông tin.");
      setEditing(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể cập nhật");
    } finally {
      setBusy(false);
    }
  };
  const upload = async (file?: File) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024)
      return setError("Ảnh đại diện tối đa 5 MB.");
    setBusy(true);
    setError("");
    try {
      const data = await api.uploadAvatar(file);
      setProfile(data);
      await refreshSession();
      setMessage("Đã cập nhật ảnh đại diện.");
      setAvatarOpen(false);
      setAvatarFile(undefined);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể tải ảnh");
    } finally {
      setBusy(false);
    }
  };
  if (!profile)
    return <div className="notice">{error || "Đang tải hồ sơ…"}</div>;
  return (
    <>
      <div className="account-section-heading">
        <h2>Thông tin cá nhân</h2>
        <p>
          Quản lý hồ sơ, thông tin liên hệ và cách bạn đăng nhập vào BlueBook.
        </p>
      </div>
      <div className="profile-editor">
        <div className="profile-avatar bb-surface" data-surface="base">
          <div>
            {profile.avatarUrl ? (
              <img src={profile.avatarUrl} alt="Ảnh đại diện" />
            ) : (
              <img
                className="profile-placeholder"
                src="/account-assets/imgProfileIcon.svg"
                alt=""
              />
            )}
          </div>
          <b>{profile.name}</b>
          <span>Tài khoản BlueBook</span>
          <Action variant="secondary"
            className="outline-button"
            onClick={() => {
              setError("");
              setAvatarOpen(true);
            }}
          >
            <Camera size={16} />
            Thay ảnh
          </Action>
          <small>JPG, PNG, WebP, AVIF · 5 MB</small>
        </div>
        <section className="profile-details bb-surface" data-surface="base">
          <h3>Thông tin cơ bản</h3>
          <p>Cập nhật thông tin hiển thị trên tài khoản của bạn.</p>
          {editing ? (
            <form className="account-form profile-form" aria-describedby={error ? "profile-save-error" : undefined} onSubmit={save}>
              <label>
                Họ và tên
                <input
                  data-control="" data-density="comfortable"
                  autoFocus
                  required
                  minLength={2}
                  maxLength={180}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
              {error && (
                <div id="profile-save-error" data-field-error="" className="form-error" role="alert">
                  {error}
                </div>
              )}
              <div className="form-actions">
                <Action variant="secondary"
                  type="button"
                  className="outline-button"
                  disabled={busy}
                  onClick={() => {
                    setEditing(false);
                    setName(profile.name);
                    setError("");
                  }}
                >
                  Hủy
                </Action>
                <Action type="submit" className="primary-button" loading={busy} loadingLabel="Đang lưu...">
                  Lưu thay đổi
                </Action>
              </div>
            </form>
          ) : (
            <div className="profile-name-row">
              <div>
                <span className="account-label">HỌ VÀ TÊN</span>
                <strong>{profile.name}</strong>
              </div>
              <Action variant="secondary"
                className="outline-button"
                onClick={() => {
                  setEditing(true);
                  setError("");
                  setMessage("");
                }}
              >
                <Pencil size={16} />
                Sửa
              </Action>
            </div>
          )}
          <div className="profile-readonly">
            <span className="account-label">EMAIL</span>
            <strong>{profile.email}</strong>
            <small>Email đăng ký không thể thay đổi.</small>
          </div>
        </section>
      </div>
      {!editing && error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="form-success" role="status">
          {message}
        </div>
      )}
      <section className="profile-security">
        <div>
          <span className="account-label">TÀI KHOẢN & BẢO MẬT</span>
          <h3>Phương thức đăng nhập</h3>
          <p>
            {profile.authProvider === "google" ? "Google" : "Email và mật khẩu"}
          </p>
          <small>Bạn có thể quản lý bảo mật trong mục Bảo mật.</small>
        </div>
        <div>
          <img src="/account-assets/imgSecurityBookAccent.svg" alt="" />
          <Link data-action="" data-variant="secondary" data-density="comfortable" className="outline-button" to="/account/security">
            <ShieldCheck size={16} />
            Đi tới Bảo mật
          </Link>
        </div>
      </section>
      {avatarOpen && (
        <AccountModal
          title="Thay Ảnh đại diện"
          description="Chọn ảnh hiển thị cho tài khoản BlueBook của bạn."
          busy={busy}
          onClose={() => {
            setAvatarOpen(false);
            setAvatarFile(undefined);
          }}
          width={530}
          footer={
            <>
              <Action variant="secondary"
                className="outline-button"
                disabled={busy}
                onClick={() => setAvatarOpen(false)}
              >
                Hủy
              </Action>
              <Action loading={busy} loadingLabel="Đang tải…"
                className="primary-button"
                disabled={busy || !avatarFile}
                onClick={() => void upload(avatarFile)}
              >
                Lưu ảnh
              </Action>
            </>
          }
        >
          <div className="avatar-modal-preview">
            {avatarPreview || profile.avatarUrl ? (
              <img
                src={avatarPreview || profile.avatarUrl || undefined}
                alt="Ảnh đại diện"
              />
            ) : (
              <img
                className="profile-placeholder"
                src="/account-assets/imgProfileIcon.svg"
                alt=""
              />
            )}
          </div>
          <label className="avatar-upload">
            <span>+</span>
            <b>Chọn ảnh từ thiết bị</b>
            <small>JPG, PNG, WebP hoặc AVIF · tối đa 5 MB</small>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={(event) => setAvatarFile(event.target.files?.[0])}
            />
          </label>
          <p className="avatar-upload-hint">
            {avatarFile?.name ||
              "Ảnh vuông sẽ hiển thị đẹp nhất trong khung tròn."}
          </p>
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
        </AccountModal>
      )}
    </>
  );
}
