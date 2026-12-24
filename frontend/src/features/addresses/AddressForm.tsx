import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Action } from '../../components/Action';
import type { ReactNode } from 'react';
import { administrativeApi } from '../../services/administrative';
import type { AdministrativeDivision } from '../../services/administrative';
import type { Address, AddressInput } from '../../types/app';
import { validateAddress } from './addressText';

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
    if (event.key === 'Escape' && open) { event.stopPropagation(); setOpen(false); return; }
    if (!open && (event.key === 'Enter' || event.key === 'ArrowDown')) { event.preventDefault(); setOpen(true); return; }
    if (!open || !filtered.length) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex(index => Math.min(index + 1, filtered.length - 1)); }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex(index => Math.max(index - 1, 0)); }
    if (event.key === 'Enter') { event.preventDefault(); choose(filtered[activeIndex]); }
  };

  return <div className={`administrative-combobox${open ? ' open' : ''}${disabled ? ' disabled' : ''}`} ref={rootRef} onKeyDown={onKeyDown}>
    <button type="button" className="administrative-combobox-trigger" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(current => !current)}>
      <span className={value ? '' : 'placeholder'}>{loading ? 'Đang tải…' : value || placeholder}</span><span className="administrative-combobox-chevron" aria-hidden="true">⌄</span>
    </button>
    {open && <div className="administrative-combobox-menu">
      <input ref={searchRef} className="administrative-combobox-search" value={search} onChange={event => { setSearch(event.target.value); setActiveIndex(0); }} placeholder={searchPlaceholder} aria-label={searchPlaceholder}/>
      <div className="administrative-combobox-options" role="listbox">
        {filtered.length ? filtered.map((option, index) => <button type="button" role="option" aria-selected={option.name === value} className={`${option.name === value ? 'selected ' : ''}${index === activeIndex ? 'active' : ''}`} key={option.code} onMouseEnter={() => setActiveIndex(index)} onClick={() => choose(option)}>{option.name}</button>) : <p>Không tìm thấy kết quả</p>}
      </div>
    </div>}
  </div>;
}

export function AddressForm({ density, formId, hideActions = false, multilineAddress = false, initial, busy, submitLabel = 'Lưu địa chỉ', showDefaultOption = true, administrativeMode = true, vietnamPhone = false, requireAdministrative = false, extraControl, onChange, onSubmit, onCancel }: { density?: 'comfortable' | 'compact'; formId?: string; hideActions?: boolean; multilineAddress?: boolean; initial?: Address | AddressInput | null; busy?: boolean; submitLabel?: string; showDefaultOption?: boolean; administrativeMode?: boolean; vietnamPhone?: boolean; requireAdministrative?: boolean; extraControl?: ReactNode; onChange?: (value: AddressInput) => void; onSubmit: (value: AddressInput) => Promise<void> | void; onCancel?: () => void }) {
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
  const sanitizePhone = (raw: string) => {
    let digits = raw.replace(/\D/g, '');
    if (vietnamPhone) {
      if (digits.startsWith('84') && digits.length > 9) digits = digits.slice(2);
      digits = digits.startsWith('0') ? digits.slice(0, 10) : digits.slice(0, 9);
    } else {
      digits = digits.slice(0, 11);
    }
    return digits;
  };
  const onPhoneChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    update({ ...form, phone: sanitizePhone(event.target.value) });
  };
  const validatePhoneNow = (raw: string) => {
    const digits = raw.replace(/\D/g, '').replace(/^84(?=\d{9}$)/, '').replace(/^0/, '');
    if (vietnamPhone && !/^[35789][0-9]{8}$/.test(digits)) {
      return 'Số điện thoại Việt Nam gồm 9 chữ số sau +84 (đầu số 3, 5, 7, 8, 9), hoặc 10 chữ số bắt đầu bằng 0.';
    }
    return undefined;
  };
  const selectProvince = (province: AdministrativeDivision) => {
    setProvinceCode(province.code);
    setWards([]);
    setAdministrativeError('');
    update({ ...form, province: province.name, ward: '', district: '' });
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const digits = form.phone.replace(/\D/g, '').replace(/^84(?=\d{9}$)/, '').replace(/^0/, '');
    const phone = vietnamPhone ? `+84${digits}` : form.phone.trim();
    const errors: Partial<Record<keyof AddressInput, string>> = validateAddress({ ...form, phone });
    const vnPhoneError = validatePhoneNow(form.phone);
    if (vnPhoneError) errors.phone = vnPhoneError;
    if (requireAdministrative && (!provinceCode || !form.province)) errors.province = 'Vui lòng chọn tỉnh / thành phố.';
    if (requireAdministrative && !wards.some(ward => ward.name === form.ward)) errors.ward = 'Vui lòng chọn phường / xã / đặc khu trong danh sách.';
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    void onSubmit({ ...form, recipientName: form.recipientName.trim(), phone, addressLine: form.addressLine.trim(), ward: form.ward.trim(), district: form.district.trim(), province: form.province.trim(), note: form.note.trim() });
  };
  const requiredFields = <><label>Người nhận<input {...control} autoComplete="name" aria-describedby={fieldErrors.recipientName ? `${errorId}-recipientName` : undefined} aria-invalid={Boolean(fieldErrors.recipientName)} value={form.recipientName} onChange={field('recipientName')}/>{fieldErrors.recipientName && <small id={`${errorId}-recipientName`} data-field-error="" className={density ? undefined : "field-error"}>{fieldErrors.recipientName}</small>}</label><label>Số điện thoại<div className={vietnamPhone ? 'address-phone-control' : undefined} data-invalid={Boolean(fieldErrors.phone) || undefined}>{vietnamPhone && <span className="address-phone-prefix"><span aria-hidden="true">🇻🇳</span> +84</span>}<input {...control} type="tel" inputMode="numeric" pattern="[0-9]*" autoComplete="tel-national" aria-describedby={fieldErrors.phone ? `${errorId}-phone` : undefined} aria-invalid={Boolean(fieldErrors.phone)} maxLength={vietnamPhone ? 10 : 11} value={vietnamPhone ? form.phone.replace(/^\+84/, '') : form.phone} onChange={onPhoneChange} onBlur={() => { if (!form.phone.trim()) return; const err = validatePhoneNow(form.phone); if (err) setFieldErrors(curr => ({ ...curr, phone: err })); }} placeholder={vietnamPhone ? 'Ví dụ: 912 345 678' : undefined}/></div>{fieldErrors.phone && <small id={`${errorId}-phone`} data-field-error="" className={density ? undefined : "field-error"}>{fieldErrors.phone}</small>}</label></>;
  const addressField = <label className="full">{administrativeMode ? 'Địa chỉ chi tiết' : 'Địa chỉ'}{multilineAddress ? <textarea rows={3} {...control} aria-describedby={fieldErrors.addressLine ? `${errorId}-addressLine` : undefined} aria-invalid={Boolean(fieldErrors.addressLine)} value={form.addressLine} onChange={field('addressLine')} placeholder="Số nhà, tên đường, tòa nhà..."/> : <input {...control} aria-describedby={fieldErrors.addressLine ? `${errorId}-addressLine` : undefined} aria-invalid={Boolean(fieldErrors.addressLine)} value={form.addressLine} onChange={field('addressLine')} placeholder={administrativeMode ? 'Số nhà, tên đường, tòa nhà...' : 'Số nhà, tên đường'}/>}{fieldErrors.addressLine && <small id={`${errorId}-addressLine`} data-field-error="" className={density ? undefined : "field-error"}>{fieldErrors.addressLine}</small>}</label>;
  return <form id={formId} className="address-form" noValidate onSubmit={submit}>
    {administrativeMode ? <div className="address-form-grid checkout-administrative-grid">{requiredFields}<label>Tỉnh / Thành phố<SearchableAdministrativeSelect value={form.province} options={provinces} loading={!provinces.length && !administrativeError} disabled={!provinces.length} placeholder={provinces.length ? 'Chọn tỉnh / thành phố' : 'Không tải được tỉnh / thành phố'} searchPlaceholder="Tìm tỉnh / thành phố..." onSelect={selectProvince}/></label><label>Phường / Xã / Đặc khu<SearchableAdministrativeSelect value={form.ward} options={wards} loading={loadingWards} disabled={!provinceCode || loadingWards} placeholder={!provinceCode ? 'Chọn tỉnh / thành phố trước' : loadingWards ? 'Đang tải phường / xã...' : 'Chọn phường / xã'} searchPlaceholder="Tìm phường / xã..." onSelect={ward => update({ ...form, ward: ward.name, district: ward.name === form.ward ? form.district : '' })}/></label>{addressField}{administrativeError && <div className="form-error full">Không tải được danh mục địa chỉ. Vui lòng kiểm tra kết nối và mở lại biểu mẫu.</div>}</div> : <div className="address-form-grid">{requiredFields}{addressField}<label>Phường / xã<input value={form.ward} onChange={field('ward')}/></label><label>Quận / huyện<input value={form.district} onChange={field('district')}/></label><label className="full">Tỉnh / thành phố<input value={form.province} onChange={field('province')}/></label><label className="full">Ghi chú<textarea value={form.note} onChange={field('note')} placeholder="Ví dụ: gọi trước khi giao"/></label></div>}
    {(fieldErrors.province || fieldErrors.ward) && <p className="form-error" role="alert">{fieldErrors.province || fieldErrors.ward}</p>}
    {showDefaultOption && <label className="check-field"><input type="checkbox" checked={form.isDefault} onChange={event => update({ ...form, isDefault: event.target.checked })}/> Đặt làm địa chỉ mặc định</label>}
    {extraControl}
    {!hideActions && <div className="form-actions">{onCancel && <button type="button" className="outline-button" disabled={busy} onClick={onCancel}>Hủy</button>}{density ? <Action density={density} type="submit" className="primary-button" loading={busy} loadingLabel="Đang lưu...">{submitLabel}</Action> : <button className="primary-button" disabled={busy}>{busy ? 'Đang lưu...' : submitLabel}</button>}</div>}
  </form>;
}
