import { forwardRef, type ButtonHTMLAttributes } from 'react';

type ActionProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger';
  density?: 'comfortable' | 'compact';
  loading?: boolean;
  loadingLabel?: string;
};

/** Native action only. Navigation keeps its Link; callers own async state. */
export const Action = forwardRef<HTMLButtonElement, ActionProps>(function Action(
  { variant = 'primary', density = 'comfortable', loading = false, loadingLabel = 'Đang xử lý…',
    disabled, type = 'button', children, ...props }, ref,
) {
  return <button {...props} ref={ref} type={type} data-action="" data-variant={variant} data-density={density}
    disabled={disabled || loading} aria-busy={loading || undefined}>
    <span data-action-label="" aria-hidden={loading || undefined}>{children}</span>
    {loading && <span data-action-progress="">{loadingLabel}</span>}
  </button>;
});
