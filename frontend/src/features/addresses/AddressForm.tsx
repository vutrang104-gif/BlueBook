import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Action } from '../../components/Action';
import type { ReactNode } from 'react';
import { administrativeApi } from '../../services/administrative';
import type { AdministrativeDivision } from '../../services/administrative';
import type { Address, AddressInput } from '../../types/app';

export const emptyAddress: AddressInput = { recipientName: '', phone: '', addressLine: '', ward: '', district: '', province: '', note: '', isDefault: false };

function SearchableAdministrativeSelect({ value, options, placeholder, searchPlaceholder, disabled = false, loading = false, onSelect }: {
  value: string;
  options: AdministrativeDivision[];
  placeholder: string;
  searchPlaceholder: string;
  disabled?: boolean;
  loading?: boolean;
  onSelect: (option: AdministrativeDivision) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('vi');
    return query ? options.filter(option => option.name.toLocaleLowerCase('vi').includes(query)) : options;
  }, [options, search]);

  useEffect(() => {
    const closeOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', closeOutside);
    return () => document.removeEventListener('mousedown', closeOutside);
  }, []);
  useEffect(() => {
    if (!open) return;
    setSearch('');
    setActiveIndex(0);
    requestAnimationFrame(() => searchRef.current?.focus());
  }, [open]);
  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);

  const choose = (option: AdministrativeDivision) => {
    onSelect(option);
    setOpen(false);
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') { setOpen(false); return; }
    if (!open && (event.key === 'Enter' || event.key === 'ArrowDown')) { event.preventDefault(); setOpen(true); return; }
    if (!open || !filtered.length) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex(index => Math.min(index + 1, filtered.length - 1)); }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex(index => Math.max(index - 1, 0)); }
    if (event.key === 'Enter') { event.preventDefault(); choose(filtered[activeIndex]); }
  };

  return <div className={`administrative-combobox${open ? ' open' : ''}${disabled ? ' disabled' : ''}`} ref={rootRef} onKeyDown={onKeyDown}>
    <button type="button" className="administrative-combobox-trigger" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(current => !current)}>
      <span className={value ? '' : 'placeholder'}>{loading ? placeholder : value || placeholder}</span><span className="administrative-combobox-chevron" aria-hidden="true">⌄</span>
    </button>
    {open && <div className="administrative-combobox-menu">
      <input ref={searchRef} className="administrative-combobox-search" value={search} onChange={event => { setSearch(event.target.value); setActiveIndex(0); }} placeholder={searchPlaceholder} aria-label={searchPlaceholder}/>
      <div className="administrative-combobox-options" role="listbox">
        {filtered.length ? filtered.map((option, index) => <button type="button" role="option" aria-selected={option.name === value} className={`${option.name === value ? 'selected ' : ''}${index === activeIndex ? 'active' : ''}`} key={option.code} onMouseEnter={() => setActiveIndex(index)} onClick={() => choose(option)}>{option.name}</button>) : <p>Không tìm thấy kết quả</p>}
      </div>
    </div>}
  </div>;
}

export function AddressForm({ density, formId, hideActions = false, multilineAddress = false, initial, busy, submitLabel = 'Lưu địa chỉ', showDefaultOption = true, administrativeMode = true, extraControl, onChange, onSubmit, onCancel }: { density?: 'comfortable' | 'compact'; formId?: string; hideActions?: boolean; multilineAddress?: boolean; initial?: Address | AddressInput | null; busy?: boolean; submitLabel?: string; showDefaultOption?: boolean; administrativeMode?: boolean; extraControl?: ReactNode; onChange?: (value: AddressInput) => void; onSubmit: (value: AddressInput) => Promise<void> | void; onCancel?: () => void }) {
  const errorId = useId();
  const control = density ? { 'data-control': '', 'data-density': density } : {};
  const [form, setForm] = useState<AddressInput>(initial ? { recipientName: initial.recipientName, phone: initial.phone, addressLine: initial.addressLine, ward: initial.ward, district: initial.district, province: initial.province, note: initial.note, isDefault: initial.isDefault } : emptyAddress);
  const [provinces, setProvinces] = useState<AdministrativeDivision[]>([]);
  const [wards, setWards] = useState<AdministrativeDivision[]>([]);
  const [provinceCode, setProvinceCode] = useState<number | null>(null);
  const [administrativeError, setAdministrativeError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof AddressInput, string>>>({});
  const [loadingWards, setLoadingWards] = useState(false);
  useEffect(() => { if (initial) setForm({ recipientName: initial.recipientName, phone: initial.phone, addressLine: initial.addressLine, ward: initial.ward, district: initial.district, province: initial.province, note: initial.note, isDefault: initial.isDefault }); }, [initial]);
  useEffect(() => {
    if (!administrativeMode) return;
    let active = true;
    setAdministrativeError('');
    administrativeApi.provinces().then(data => {
      if (!active) return;
      setProvinces(data);
      const current = data.find(item => item.name === form.province);
      if (current) setProvinceCode(current.code);
    }).catch(reason => { if (active) setAdministrativeError(reason instanceof Error ? reason.message : 'Không thể tải tỉnh/thành phố'); });
    return () => { active = false; };
  }, [administrativeMode]);
  useEffect(() => {
    if (!administrativeMode || !provinceCode) { setWards([]); return; }
    let active = true;
    setLoadingWards(true);
    setAdministrativeError('');
    administrativeApi.wards(provinceCode)
      .then(data => { if (active) setWards(data); })
      .catch(reason => { if (active) setAdministrativeError(reason instanceof Error ? reason.message : 'Không thể tải phường/xã'); })
      .finally(() => { if (active) setLoadingWards(false); });
    return () => { active = false; };
  }, [administrativeMode, provinceCode]);
  const update = (next: AddressInput) => {
    setForm(next);
    setFieldErrors(current => {
      const cleared = { ...current };
      (Object.keys(next) as (keyof AddressInput)[]).forEach(key => {
        if (next[key] !== form[key]) delete cleared[key];
      });
      return cleared;
    });
    onChange?.(next);
  };
  const field = (key: keyof AddressInput) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update({ ...form, [key]: event.target.value });
  const selectProvince = (province: AdministrativeDivision) => {
    setProvinceCode(province.code);
    setWards([]);
    setAdministrativeError('');
    update({ ...form, province: province.name, ward: '', district: '', note: '' });
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const errors: Partial<Record<keyof AddressInput, string>> = {};
    if (form.recipientName.trim().length < 2) errors.recipientName = 'Vui lòng nhập họ tên người nhận.';
    if (!/^(?:\+84|0)[0-9]{8,10}$/.test(form.phone.trim())) errors.phone = 'Vui lòng nhập số điện thoại hợp lệ.';
    if (form.addressLine.trim().length < 5) errors.addressLine = 'Vui lòng nhập địa chỉ giao hàng.';
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    void onSubmit({ ...form, recipientName: form.recipientName.trim(), phone: form.phone.trim(), addressLine: form.addressLine.trim(), ward: form.ward.trim(), district: administrativeMode ? '' : form.district.trim(), province: form.province.trim(), note: administrativeMode ? '' : form.note.trim() });
  };
  const requiredFields = <><label>Người nhận<input {...control} aria-describedby={fieldErrors.recipientName ? `${errorId}-recipientName` : undefined} aria-invalid={Boolean(fieldErrors.recipientName)} value={form.recipientName} onChange={field('recipientName')}/>{fieldErrors.recipientName && <small id={`${errorId}-recipientName`} data-field-error="" className={density ? undefined : "field-error"}>{fieldErrors.recipientName}</small>}</label><label>Số điện thoại<input {...control} aria-describedby={fieldErrors.phone ? `${errorId}-phone` : undefined} aria-invalid={Boolean(fieldErrors.phone)} maxLength={30} value={form.phone} onChange={field('phone')}/>{fieldErrors.phone && <small id={`${errorId}-phone`} data-field-error="" className={density ? undefined : "field-error"}>{fieldErrors.phone}</small>}</label></>;
  const addressField = <label className="full">{administrativeMode ? 'Địa chỉ chi tiết' : 'Địa chỉ'}{multilineAddress ? <textarea rows={3} {...control} aria-describedby={fieldErrors.addressLine ? `${errorId}-addressLine` : undefined} aria-invalid={Boolean(fieldErrors.addressLine)} value={form.addressLine} onChange={field('addressLine')} placeholder="Số nhà, tên đường, tòa nhà..."/> : <input {...control} aria-describedby={fieldErrors.addressLine ? `${errorId}-addressLine` : undefined} aria-invalid={Boolean(fieldErrors.addressLine)} value={form.addressLine} onChange={field('addressLine')} placeholder={administrativeMode ? 'Số nhà, tên đường, tòa nhà...' : 'Số nhà, tên đường'}/>}{fieldErrors.addressLine && <small id={`${errorId}-addressLine`} data-field-error="" className={density ? undefined : "field-error"}>{fieldErrors.addressLine}</small>}</label>;
  return <form id={formId} className="address-form" noValidate onSubmit={submit}>
    {administrativeMode ? <div className="address-form-grid checkout-administrative-grid">{requiredFields}<label>Tỉnh / Thành phố<SearchableAdministrativeSelect value={form.province} options={provinces} loading={!provinces.length && !administrativeError} disabled={!provinces.length} placeholder={provinces.length ? 'Chọn tỉnh / thành phố' : 'Đang tải tỉnh / thành phố...'} searchPlaceholder="Tìm tỉnh / thành phố..." onSelect={selectProvince}/></label><label>Phường / Xã / Đặc khu<SearchableAdministrativeSelect value={form.ward} options={wards} loading={loadingWards} disabled={!provinceCode || loadingWards} placeholder={!provinceCode ? 'Chọn tỉnh / thành phố trước' : loadingWards ? 'Đang tải phường / xã...' : 'Chọn phường / xã'} searchPlaceholder="Tìm phường / xã..." onSelect={ward => update({ ...form, ward: ward.name })}/></label>{addressField}{administrativeError && <div className="form-error full">Không tải được danh mục địa chỉ. Thử lại.</div>}</div> : <div className="address-form-grid">{requiredFields}{addressField}<label>Phường / xã<input value={form.ward} onChange={field('ward')}/></label><label>Quận / huyện<input value={form.district} onChange={field('district')}/></label><label className="full">Tỉnh / thành phố<input value={form.province} onChange={field('province')}/></label><label className="full">Ghi chú<textarea value={form.note} onChange={field('note')} placeholder="Ví dụ: gọi trước khi giao"/></label></div>}
    {showDefaultOption && <label className="check-field"><input type="checkbox" checked={form.isDefault} onChange={event => update({ ...form, isDefault: event.target.checked })}/> Đặt làm địa chỉ mặc định</label>}
    {extraControl}
    {!hideActions && <div className="form-actions">{onCancel && <button type="button" className="outline-button" onClick={onCancel}>Hủy</button>}{density ? <Action density={density} type="submit" className="primary-button" loading={busy} loadingLabel="Đang lưu...">{submitLabel}</Action> : <button className="primary-button" disabled={busy}>{busy ? 'Đang lưu...' : submitLabel}</button>}</div>}
  </form>;
}
