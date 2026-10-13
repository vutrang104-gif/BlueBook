import type { VoucherAllowance } from '../../types/app';

export function voucherAllowanceLabel(usage:VoucherAllowance):string|null {
  if(usage.perUserLimit===null||usage.remainingByUser===null)return null;
  return usage.usedByUser===0?`×${usage.remainingByUser}`:`Còn ${usage.remainingByUser}/${usage.perUserLimit} lượt`;
}
