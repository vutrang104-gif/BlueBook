import { useEffect,useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { adminApi } from '../api';
import { Empty,ErrorState,Loading,money,PageHeader,Pagination,statusLabel } from '../components/Common';
import type { Order } from '../../types/app';
import type { Page } from '../types';

export function OrdersPage(){
  const [params]=useSearchParams();
  const requestedStatus=params.get('status')||'',routeStatus=Object.hasOwn(statusLabel,requestedStatus)?requestedStatus:'';
  const navigate=useNavigate(),[data,setData]=useState<Page<Order>|null>(null),[query,setQuery]=useState({q:'',status:routeStatus,sort:'newest',from:'',to:'',page:1}),[error,setError]=useState('');
  useEffect(()=>{setQuery(current=>current.status===routeStatus?current:{...current,status:routeStatus,page:1})},[routeStatus]);
  useEffect(()=>{let current=true;setData(null);setError('');adminApi.orders({...query,limit:20}).then(result=>{if(current)setData(result)}).catch(e=>{if(current)setError(e.message)});return()=>{current=false}},[query.q,query.status,query.sort,query.from,query.to,query.page]);
  const set=(key:string,value:string|number)=>setQuery(current=>({...current,[key]:value,page:key==='page'?Number(value):1}));
  return <><PageHeader eyebrow="BÁN HÀNG" title="Đơn hàng" description="Xử lý đơn theo trạng thái rõ ràng, với tồn kho nhất quán và lịch sử được bảo toàn."/><div className="bo-toolbar"><input placeholder="Mã đơn, khách hàng, email, SĐT, tên sách" value={query.q} onChange={e=>set('q',e.target.value)}/><select value={query.status} onChange={e=>set('status',e.target.value)}><option value="">Mọi trạng thái</option>{Object.entries(statusLabel).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><input type="date" value={query.from} onChange={e=>set('from',e.target.value)}/><input type="date" value={query.to} onChange={e=>set('to',e.target.value)}/><select value={query.sort} onChange={e=>set('sort',e.target.value)}><option value="newest">Mới nhất</option><option value="oldest">Cũ nhất</option><option value="total_desc">Tổng cao → thấp</option><option value="total_asc">Tổng thấp → cao</option></select></div>{error&&<ErrorState message={error}/>} {!data?<Loading/>:<section className="bo-panel bo-table-panel">{!data.items.length?<Empty>Không có đơn phù hợp với bộ lọc.</Empty>:<div className="bo-table-wrap"><table><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Ngày tạo</th><th>Tổng tiền</th><th>Trạng thái</th><th></th></tr></thead><tbody>{data.items.map(order=><tr key={order.id}><td><b>#{String(order.id).padStart(4,'0')}</b></td><td><b>{order.customer_name}</b><small>{order.email}<br/>{order.phone}</small></td><td>{new Date(order.created_at).toLocaleString('vi-VN')}</td><td><b>{money.format(order.total)}</b></td><td><em className={`bo-status ${order.status}`}>{statusLabel[order.status]}</em></td><td><button className="bo-link" onClick={()=>navigate(`/admin/orders/${order.id}`)}>Xem chi tiết</button></td></tr>)}</tbody></table></div>}<Pagination page={data.page} total={data.total} limit={data.limit} onChange={page=>set('page',page)}/></section>}</>;
}
