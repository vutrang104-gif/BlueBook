import { useToast } from '../../components/Toast';
import { CalendarDays, Landmark, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from 'react-router-dom';
import { BankLogo, findBank } from "../../components/BankLogo";
import { adminApi } from "../api";
import { Empty, ErrorState, Loading, Modal, PageHeader, StatusBadge, money } from "../components/Common";
import { withdrawalCode, withdrawalCounts, withdrawalDateValidation, withdrawalRows } from '../withdrawalPresentation';
import type { AdminWithdrawal } from "../types";

const statusLabel = { pending: "Chờ xử lý", completed: "Hoàn tất", rejected: "Bị từ chối" };
export function WithdrawalsPage() {
  const toast=useToast();
  const [params]=useSearchParams();
  const statusParam=params.get('status');
  const initialTab=statusParam==='completed'||statusParam==='rejected'?statusParam:'pending';
  const [items, setItems] = useState<AdminWithdrawal[] | null>(null);
  const [error, setError] = useState("");
  const [tab,setTab]=useState<AdminWithdrawal['status']>(initialTab),[search,setSearch]=useState(''),[sort,setSort]=useState<'newest'|'oldest'>('newest');
  const [range,setRange]=useState({from:'',to:''}),[rangeDraft,setRangeDraft]=useState({from:'',to:''}),[dateOpen,setDateOpen]=useState(false),[dateError,setDateError]=useState('');
  useEffect(()=>{setTab(initialTab)},[statusParam]);
  const [selected,setSelected]=useState<AdminWithdrawal|null>(null),[action,setAction]=useState<'completed'|'rejected'|null>(null),[note,setNote]=useState(''),[reference,setReference]=useState(''),[busy,setBusy]=useState(false),[actionError,setActionError]=useState('');
  const load = async () => {setError('');try{setItems(await adminApi.withdrawals())}catch(reason){setError((reason as Error).message)}};
  useEffect(() => {let current=true;adminApi.withdrawals().then(data=>{if(current)setItems(data)}).catch(reason=>{if(current)setError(reason.message)});return()=>{current=false}}, []);
  const open=(withdrawal:AdminWithdrawal)=>{setSelected(withdrawal);setAction(null);setActionError('');setNote('');setReference('')};
  const act = async () => {
    if(!selected||selected.status!=='pending'||!action||busy)return;
    if(action==='rejected'&&!note.trim()){setActionError('Vui lòng nhập lý do từ chối.');return}
    setBusy(true);setActionError('');
    try { await adminApi.reviewWithdrawal(selected.id,action,note.trim(),action==='completed'?reference.trim():'');toast.success('Đã xử lý yêu cầu.');setSelected(null);setAction(null);await load(); }
    catch (reason) { setActionError((reason as Error).message); }finally{setBusy(false)}
  };
  if (!items) return error ? <ErrorState message={error}/> : <Loading/>;
  const counts=withdrawalCounts(items,search,range),rows=withdrawalRows(items,tab,search,sort,range);
  return <><PageHeader eyebrow="TÀI CHÍNH" title="Yêu cầu rút tiền" description="Mở yêu cầu để đối soát thông tin và xác nhận chuyển khoản."/>
    <div className="bo-withdrawal-tabs" role="group" aria-label="Trạng thái yêu cầu">{(['pending','completed','rejected'] as const).map(status=><button key={status} aria-pressed={tab===status} className={tab===status?'active':''} onClick={()=>setTab(status)}>{statusLabel[status]} <span>({counts[status]})</span></button>)}</div>
    <div className="bo-moderation-toolbar bo-withdrawal-toolbar"><label className="bo-search"><Search/><input aria-label="Tìm yêu cầu rút tiền" placeholder="Tìm mã yêu cầu / khách hàng..." value={search} onChange={event=>setSearch(event.target.value)}/></label><button className="bo-date-filter" aria-haspopup="dialog" aria-expanded={dateOpen} onClick={()=>{setRangeDraft({...range});setDateError('');setDateOpen(true)}}><CalendarDays size={16}/>{range.from||range.to?`${range.from?range.from.split('-').reverse().join('/'):'…'} – ${range.to?range.to.split('-').reverse().join('/'):'…'}`:'Khoảng ngày'}</button><select aria-label="Sắp xếp thời gian" value={sort} onChange={event=>setSort(event.target.value as 'newest'|'oldest')}><option value="newest">Mới nhất</option><option value="oldest">Cũ nhất</option></select></div>
    {error&&<ErrorState message={error}/>}
    {!rows.length?<Empty>{search.trim()||range.from||range.to?'Không có yêu cầu phù hợp với bộ lọc.':tab==='pending'?'Không có yêu cầu rút tiền đang chờ xử lý.':tab==='completed'?'Không có yêu cầu rút tiền đã hoàn tất.':'Không có yêu cầu rút tiền bị từ chối.'}</Empty>:<div className="bo-table-wrap"><table className="bo-table bo-withdrawal-table"><thead><tr><th>Mã yêu cầu</th><th>Khách hàng</th><th>Số tiền</th><th>Ngân hàng</th><th>Ngày yêu cầu</th><th>Trạng thái</th></tr></thead><tbody>{rows.map(withdrawal=><tr key={withdrawal.id} tabIndex={0} role="button" aria-label={`Xem yêu cầu ${withdrawalCode(withdrawal.id)}`} onClick={()=>open(withdrawal)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();open(withdrawal)}}}><td><b>#{withdrawalCode(withdrawal.id)}</b></td><td><b>{withdrawal.customer_name}</b><small>{withdrawal.email}</small></td><td className="bo-nowrap"><b>{money.format(Number(withdrawal.amount))}</b></td><td>{withdrawal.bank_name_snapshot}</td><td>{new Date(withdrawal.requested_at).toLocaleString('vi-VN')}</td><td><StatusBadge status={withdrawal.status}>{statusLabel[withdrawal.status]}</StatusBadge></td></tr>)}</tbody></table></div>}
    {dateOpen&&<Modal title="Khoảng ngày yêu cầu" onClose={()=>setDateOpen(false)}><form className="bo-form" onSubmit={event=>{event.preventDefault();const validation=withdrawalDateValidation(rangeDraft);if(validation){setDateError(validation);return}setRange({...rangeDraft});setDateOpen(false)}}><div className="bo-form-grid"><label>Từ ngày<input autoFocus type="date" value={rangeDraft.from} onChange={event=>{setRangeDraft(current=>({...current,from:event.target.value}));setDateError('')}}/></label><label>Đến ngày<input type="date" value={rangeDraft.to} onChange={event=>{setRangeDraft(current=>({...current,to:event.target.value}));setDateError('')}}/></label></div>{dateError&&<p className="bo-form-error" role="alert">{dateError}</p>}<div className="bo-modal-actions"><button type="button" className="bo-secondary" onClick={()=>{setRange({from:'',to:''});setRangeDraft({from:'',to:''});setDateError('');setDateOpen(false)}}>Đặt lại</button><button className="bo-primary" type="submit">Áp dụng</button></div></form></Modal>}
    {selected&&<Modal title={action?(action==='completed'?'Xác nhận đã chuyển khoản?':'Từ chối yêu cầu này?'):`Yêu cầu #${withdrawalCode(selected.id)}`} busy={busy} onClose={()=>{if(!busy)setSelected(null)}}>
      {action?<><p className="bo-copy">{action==='completed'?'Xác nhận bạn đã chuyển khoản cho khách hàng?':'Yêu cầu sẽ bị từ chối và số tiền được hoàn về ví khách hàng.'}<b>#{withdrawalCode(selected.id)} · {selected.customer_name} · {money.format(Number(selected.amount))}</b></p>
        <div className="bo-form bo-withdrawal-confirm"><label>{action==='rejected'?'Lý do từ chối':'Ghi chú (tùy chọn)'}<textarea autoFocus maxLength={500} value={note} disabled={busy} onChange={event=>{setNote(event.target.value);setActionError('')}}/></label>{action==='completed'&&<label>Mã giao dịch ngân hàng (tùy chọn)<input maxLength={180} value={reference} disabled={busy} onChange={event=>setReference(event.target.value)}/></label>}</div>
        {actionError&&<p className="bo-form-error" role="alert">{actionError}</p>}
        <div className="bo-modal-actions"><button className="bo-secondary" disabled={busy} onClick={()=>{setAction(null);setActionError('')}}>Hủy</button><button className={action==='rejected'?'bo-danger-outline':'bo-primary'} disabled={busy} onClick={()=>void act()}>{busy?'Đang xử lý…':action==='rejected'?'Từ chối':'Xác nhận đã chuyển khoản'}</button></div>
      </>:<><StatusBadge status={selected.status}>{statusLabel[selected.status]}</StatusBadge><div className="bo-withdrawal-grid bo-withdrawal-detail">
        <div><span>Số tiền</span><strong>{money.format(Number(selected.amount))}</strong></div><div><span>Khách hàng</span><b>{selected.customer_name}</b><small>{selected.email}</small></div>
        <div className="bo-withdrawal-bank"><span>Ngân hàng</span><div>{findBank(selected.bank_code_snapshot)?<BankLogo code={selected.bank_code_snapshot} name={selected.bank_name_snapshot}/>:<span className="bo-bank-fallback"><Landmark/></span>}<b>{selected.bank_name_snapshot}</b></div></div>
        <div><span>Tên chủ tài khoản</span><b>{selected.account_holder_name_snapshot}</b></div><div className="bo-account-number"><span>Số tài khoản</span><b>{selected.account_number_snapshot}</b></div><div><span>Ngày yêu cầu</span><b>{new Date(selected.requested_at).toLocaleString('vi-VN')}</b></div>
        {selected.rejected_at&&<div><span>Ngày từ chối</span><b>{new Date(selected.rejected_at).toLocaleString('vi-VN')}</b></div>}{selected.completed_at&&<div><span>Ngày hoàn tất</span><b>{new Date(selected.completed_at).toLocaleString('vi-VN')}</b></div>}
        {selected.admin_note&&<div><span>{selected.status==='rejected'?'Lý do từ chối':'Ghi chú xử lý'}</span><b>{selected.admin_note}</b></div>}{selected.bank_reference&&<div><span>Mã giao dịch ngân hàng</span><b>{selected.bank_reference}</b></div>}
      </div>{selected.status==='pending'&&<div className="bo-modal-actions"><button className="bo-danger-outline" onClick={()=>{setAction('rejected');setActionError('')}}>Từ chối</button><button className="bo-primary" onClick={()=>{setAction('completed');setActionError('')}}>Xác nhận đã chuyển khoản</button></div>}</>}
    </Modal>}
  </>;
}
