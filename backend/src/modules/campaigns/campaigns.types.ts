export type ManagementStatus = 'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'ARCHIVED';
export type EffectiveStatus = Exclude<ManagementStatus, 'PUBLISHED'> | 'SCHEDULED' | 'ACTIVE' | 'ENDED';
export interface ProductLaunchInput {
  code: string;
  name: string;
  type: 'PRODUCT_LAUNCH';
  placement: 'HOME_CINEMATIC';
  startAt: string;
  endAt: string;
  bookId: number;
  creativeKey: string;
  reminderEnabled: boolean;
  displayConfig?: Record<string, unknown>;
}

export function effectiveStatus(status: ManagementStatus, start: Date, end: Date, now: Date): EffectiveStatus {
  if (status !== 'PUBLISHED') return status;
  if (now < start) return 'SCHEDULED';
  return now < end ? 'ACTIVE' : 'ENDED';
}
