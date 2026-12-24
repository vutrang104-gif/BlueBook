import type { AddressInput } from '../../types/app';

export function addressDetails(address: AddressInput) {
  return [address.ward, address.district, address.province].filter(Boolean).join(', ');
}

export function fullAddress(address: AddressInput) {
  return [address.addressLine, addressDetails(address)].filter(Boolean).join(', ');
}

export function formatAddressPhone(phone: string) {
  return phone.replace(/^(0\d{2})(\d{3})(\d{4})$/, '$1 $2 $3');
}

export function validateAddress(value: Pick<AddressInput, 'recipientName' | 'phone' | 'addressLine'>) {
  const errors: Partial<Record<keyof typeof value, string>> = {};
  if (value.recipientName.trim().length < 2) errors.recipientName = 'Vui lòng nhập họ tên người nhận.';
  if (!/^(?:\+84|0)[0-9]{8,10}$/.test(value.phone.trim())) errors.phone = 'Vui lòng nhập số điện thoại hợp lệ.';
  if (value.addressLine.trim().length < 5) errors.addressLine = 'Vui lòng nhập địa chỉ giao hàng.';
  return errors;
}
