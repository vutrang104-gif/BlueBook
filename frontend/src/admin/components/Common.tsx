import type { ReactNode, FormEvent } from 'react';
import { useRef, useState } from 'react';
import { useModalLifecycle } from '../../components/useModalLifecycle';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Ellipsis, LoaderCircle, X } from 'lucide-react';
import type { ChartPoint } from '../types';

export const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });
export const statusLabel: Record<string, string> = { pending: 'Chờ xử lý', approved: 'Đã xác nhận', completed: 'Hoàn tất', rejected: 'Đã từ chối', cancelled: 'Đã hủy' };

export function PageHeader({ title, description, action }: { eyebrow?: string; title: string; description: string; action?: ReactNode }) {
  return <header className="bo-page-head"><div className="bo-page-heading"><h1>{title}</h1><p>{description}</p></div>{action && <div className="bo-page-action">{action}</div>}</header>;
}

export function StatCard({ label, value, icon, note, tone = 'green', to }: { label: string; value: string | number; icon?: ReactNode; note?: string; tone?: 'green' | 'blue' | 'gold' | 'clay' | 'sage'; to?:string }) {
  const content=<><div className="bo-stat-icon">{icon}</div><div><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</div></>;
  return to?<Link className={`bo-stat-card ${tone} is-actionable`} to={to}>{content}</Link>:<article className={`bo-stat-card ${tone}`}>{content}</article>;
}

export function StatusBadge({ status, children }: { status: string; children?: ReactNode }) {
  return <em className={`bo-status ${status}`}>{children || statusLabel[status] || status}</em>;
}

export function ActionMenu({ children, label = 'Thêm thao tác' }: { children: ReactNode; label?: string }) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  return (
    <details ref={detailsRef} className="bo-action-menu">
      <summary aria-label={label} title={label}><Ellipsis/></summary>
      <div onClick={event => {
        if ((event.target as HTMLElement).closest('button, a') && detailsRef.current) {
          detailsRef.current.open = false;
        }
      }}>
        {children}
      </div>
    </details>
  );
}

export function Loading() { return <div className="bo-state"><LoaderCircle className="bo-spinner"/><b>Đang tải dữ liệu</b><span>BlueBook đang chuẩn bị thông tin cho bạn…</span></div>; }
export function ErrorState({ message }: { message: string }) { return <div className="bo-state error"><b>Không thể tải dữ liệu</b><span>{message}</span></div>; }
export function Empty({ children }: { children: ReactNode }) { return <div className="bo-state empty"><span className="bo-empty-mark">B</span><b>Chưa có dữ liệu</b><span>{children}</span></div>; }

export function Pagination({ page, total, limit, onChange }: { page: number; total: number; limit: number; onChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return <div className="bo-pagination"><span><b>{total}</b> kết quả · Trang {page} / {pages}</span><div><button aria-label="Trang trước" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft/>Trước</button><button aria-label="Trang sau" disabled={page >= pages} onClick={() => onChange(page + 1)}>Sau<ChevronRight/></button></div></div>;
}

export function RevenueChart({ points }: { points: ChartPoint[] }) {
  if (!points.length) return <div className="bo-chart-empty"><span className="bo-empty-mark">B</span><b>Chưa có dữ liệu doanh thu</b><small>Biểu đồ sẽ xuất hiện khi có đơn hoàn tất trong kỳ.</small></div>;
  const width = 760, height = 240, padX = 24, padTop = 24, padBottom = 42;
  const values = points.map(point => Number(point.value));
  const max = Math.max(1, ...values);
  const x = (index: number) => padX + index * ((width - padX * 2) / Math.max(1, points.length - 1));
  const y = (value: number) => padTop + (height - padTop - padBottom) * (1 - value / max);
  const line = points.map((point, index) => `${index ? 'L' : 'M'}${x(index)},${y(Number(point.value))}`).join(' ');
  const area = `${line} L${x(points.length - 1)},${height - padBottom} L${x(0)},${height - padBottom} Z`;
  const labelStep = points.length > 14 ? Math.ceil(points.length / 7) : points.length > 8 ? 2 : 1;
  return <div className="bo-chart-wrap"><div className="bo-chart-summary"><span>Đỉnh kỳ</span><b>{money.format(max === 1 && values.every(value => value === 0) ? 0 : max)}</b></div><svg className="bo-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Biểu đồ doanh thu hoàn tất">
    <defs><linearGradient id="boArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#153a57" stopOpacity=".22"/><stop offset="1" stopColor="#153a57" stopOpacity="0"/></linearGradient></defs>
    {[0,.25,.5,.75,1].map(step => <line key={step} className="bo-chart-grid" x1={padX} x2={width-padX} y1={padTop+(height-padTop-padBottom)*step} y2={padTop+(height-padTop-padBottom)*step}/>) }
    <path className="bo-chart-area" d={area}/><path className="bo-chart-line" d={line}/>
    {points.map((point,index) => <g key={point.day}><circle className="bo-chart-dot" cx={x(index)} cy={y(Number(point.value))} r="4"><title>{new Date(point.day).toLocaleDateString('vi-VN')}: {money.format(point.value)}</title></circle>{index % labelStep === 0 || index === points.length-1 ? <text x={x(index)} y={height-14} textAnchor="middle">{new Date(point.day).toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit'})}</text> : null}</g>)}
  </svg>{values.every(value => value === 0) && <div className="bo-chart-zero">Chưa phát sinh doanh thu hoàn tất trong kỳ này</div>}</div>;
}

function invalidFieldMessage(event: FormEvent<HTMLElement>) {
  const field = event.target;
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return;
  const validity = field.validity;
  event.preventDefault();
  if (field.form?.querySelector(':invalid') !== field) return;
  field.focus();
  const label = field.closest('label')?.firstChild?.textContent?.trim();
  if (validity.customError) return field.validationMessage;
  const message = validity.valueMissing ? 'Vui lòng điền thông tin này.' :
    validity.rangeUnderflow ? `Giá trị tối thiểu là ${field.getAttribute('min')}.` :
    validity.rangeOverflow ? `Giá trị tối đa là ${field.getAttribute('max')}.` :
    validity.tooShort ? `Vui lòng nhập ít nhất ${field.getAttribute('minlength')} ký tự.` :
    validity.stepMismatch ? 'Vui lòng nhập giá trị đúng bước quy định.' : 'Vui lòng kiểm tra định dạng của trường này.';
  return label ? label + ' — ' + message : message;
}

export function Modal({ title, children, onClose, wide = false, busy = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean; busy?: boolean }) {
  const dialog = useRef<HTMLElement>(null);
  const [validation, setValidation] = useState('');
  const handleInvalid = (event: FormEvent<HTMLElement>) => {
    const message = invalidFieldMessage(event);
    if (message) setValidation(message);
  };
  useModalLifecycle(dialog, onClose, { busy, initialFocus: 'input:not(:disabled), textarea:not(:disabled)' });
  return <div className="bo-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !busy) { event.preventDefault(); onClose(); } }}><section ref={dialog} onInvalidCapture={handleInvalid} onInputCapture={() => setValidation('')} tabIndex={-1} data-dialog-density="compact" className={`bo-modal${wide?' is-wide':''}`} role="dialog" aria-modal="true" aria-label={title}><button disabled={busy} className="bo-close" aria-label="Đóng" onClick={onClose}><X size={18} strokeWidth={2.2}/></button><span className="bo-overline">BLUEBOOK BACK OFFICE</span><h2>{title}</h2>{validation && <p className="bo-form-error" role="alert">{validation}</p>}{children}</section></div>;
}
