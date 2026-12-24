import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { Address } from '../../types/app';
import { formatAddressPhone, fullAddress } from './addressText';

export function CheckoutAddressPicker({ addresses, current, onSelect, onAdd, onClose }: {
  addresses: Address[];
  current: number | null;
  onSelect: (id: number) => void;
  onAdd: () => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState(current);
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); };
  }, []);

  return <dialog ref={dialog} className="checkout-address-picker" aria-labelledby={headingId}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <form onSubmit={event => {
      event.preventDefault();
      if (selected !== null) onSelect(selected);
    }}>
      <header>
        <h2 id={headingId}>Chọn địa chỉ nhận hàng</h2>
        <button type="button" aria-label="Đóng chọn địa chỉ" onClick={onClose}><X size={19}/></button>
      </header>
      <fieldset aria-label="Địa chỉ đã lưu">
        {addresses.map(address => <label key={address.id}>
          <input type="radio" name="shipping-address" value={address.id} checked={selected === address.id}
            onChange={() => setSelected(address.id)}/>
          <strong>{address.recipientName}</strong>
          <span>{formatAddressPhone(address.phone)} · {fullAddress(address)}</span>
        </label>)}
      </fieldset>
      <footer>
        <button type="submit" disabled={!addresses.some(address => address.id === selected)}>Chọn địa chỉ</button>
        <button type="button" onClick={onAdd}>+ Thêm địa chỉ</button>
      </footer>
    </form>
  </dialog>;
}
