import { Edit3, MapPin, Plus, Star, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AddressForm } from '../../features/addresses/AddressForm';
import { api } from '../../services/api';
import type { Address, AddressInput } from '../../types/app';

const fullAddress = (address: Address) => [address.addressLine, address.ward, address.province].filter(Boolean).join(', ');

export function AddressesPage() {
  const [items, setItems] = useState<Address[]>([]);
  const [editing, setEditing] = useState<Address | null | 'new'>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = () => api.addresses().then(setItems).catch(reason => setError(reason instanceof Error ? reason.message : 'Không tải được địa chỉ')).finally(() => setLoading(false));
  useEffect(() => { void load(); }, []);
  const save = async (value: AddressInput) => { setBusy(true); setError(''); try { if (editing && editing !== 'new') await api.updateAddress(editing.id, value); else await api.createAddress(value); setEditing(null); await load(); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể lưu địa chỉ'); } finally { setBusy(false); } };
  const remove = async (id: number) => { if (!window.confirm('Xóa địa chỉ này?')) return; setBusy(true); try { await api.deleteAddress(id); await load(); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể xóa địa chỉ'); } finally { setBusy(false); } };
  const makeDefault = async (id: number) => { setBusy(true); try { await api.setDefaultAddress(id); await load(); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể đặt mặc định'); } finally { setBusy(false); } };
  return <><div className="account-section-heading with-action"><h2>Sổ địa chỉ</h2><button className="primary-button" onClick={() => setEditing('new')}><Plus/>Thêm địa chỉ</button></div>{error && <div className="form-error">{error}</div>}{loading ? <div className="notice">Đang tải địa chỉ…</div> : items.length === 0 ? <div className="address-empty"><MapPin/><h3>Bạn chưa lưu địa chỉ giao hàng</h3><p>Thêm địa chỉ để dùng nhanh khi đặt sách.</p></div> : <div className="address-list">{items.map(address => <article className={address.isDefault ? 'default' : ''} key={address.id}><header><div><b>{address.recipientName}</b><span>{address.phone}</span></div>{address.isDefault && <i>Mặc định</i>}</header><p>{fullAddress(address)}</p>{address.note && <small>{address.note}</small>}<footer><button onClick={() => setEditing(address)}><Edit3/>Sửa</button><button onClick={() => void remove(address.id)} disabled={busy}><Trash2/>Xóa</button>{!address.isDefault && <button onClick={() => void makeDefault(address.id)} disabled={busy}><Star/>Đặt mặc định</button>}</footer></article>)}</div>}{editing && <div className="modal-backdrop"><section className="address-modal"><button className="close-button" onClick={() => setEditing(null)}><X/></button><h2>{editing === 'new' ? 'Thêm địa chỉ giao hàng' : 'Cập nhật địa chỉ'}</h2><AddressForm initial={editing === 'new' ? null : editing} busy={busy} onSubmit={save} onCancel={() => setEditing(null)}/></section></div>}</>;
}
