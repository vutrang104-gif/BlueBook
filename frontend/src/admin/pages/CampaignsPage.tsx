import { useEffect, useRef, useState } from 'react';
import { BookOpen, Gift, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useToast } from '../../components/Toast';
import { adminApi } from '../api';
import { Empty, ErrorState, Loading, Modal, PageHeader, Pagination, StatusBadge } from '../components/Common';
import { CampaignForm } from '../components/CampaignForm';
import { CampaignCreativeLabel } from '../components/CampaignCreativeLabel';
import { CampaignActions } from '../components/CampaignActions';
import { campaignActions, campaignBadgeTone, campaignDate, campaignError, campaignPlacementLabels, campaignStatusLabels, campaignTypeLabels } from '../campaignPresentation';
import type { Campaign, CampaignEffectiveStatus, CampaignType, Page } from '../types';
import '../campaigns.css';

export function CampaignsPage() {
  const navigate=useNavigate(),toast=useToast();
  const [query,setQuery]=useState({q:'',effectiveStatus:'' as CampaignEffectiveStatus|'',type:'' as CampaignType|'',page:1});
  const [data,setData]=useState<Page<Campaign>|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const [refresh,setRefresh]=useState(0),[create,setCreate]=useState<'choose'|'form'|null>(null);
  const [editing,setEditing]=useState<Campaign|null>(null),[opening,setOpening]=useState<number|null>(null);
  const editRequest=useRef(0);
  useEffect(()=>()=>{editRequest.current++;},[]);
  useEffect(()=>{
    let live=true;setLoading(true);setError('');
    const timer=window.setTimeout(()=>{
      adminApi.listCampaigns({...query,limit:20}).then(result=>{if(live)setData(result);})
        .catch(cause=>{if(live)setError(campaignError(cause));}).finally(()=>{if(live)setLoading(false);});
    },query.q?220:0);
    return ()=>{live=false;window.clearTimeout(timer);};
  },[query,refresh]);
  const edit=async(item:Campaign)=>{
    const request=++editRequest.current;setOpening(item.id);
    try {const result=await adminApi.getCampaign(item.id);if(request===editRequest.current){
      if(campaignActions(result).includes('edit'))setEditing(result);
      else {toast.error('Chiến dịch hiện chỉ có thể xem.');setRefresh(current=>current+1);}
    }}
    catch(cause){if(request===editRequest.current)toast.error(campaignError(cause));}
    finally{if(request===editRequest.current)setOpening(null);}
  };
  const filter=<K extends keyof typeof query>(key:K,value:(typeof query)[K])=>setQuery(current=>({...current,[key]:value,page:key==='page'?Number(value):1}));
  const filtered=Boolean(query.q||query.effectiveStatus||query.type);
  return <>
    <PageHeader eyebrow="KHUYẾN MÃI" title="Quản lý chiến dịch" description="Quản lý chiến dịch quảng bá sản phẩm và các sự kiện của BlueBook."
      action={<button className="bo-primary" onClick={()=>setCreate('choose')}><Plus/>Tạo chiến dịch</button>}/>
    <div className="bo-toolbar">
      <input aria-label="Tìm chiến dịch" placeholder="Tìm theo tên hoặc mã…" value={query.q} onChange={event=>filter('q',event.target.value)}/>
      <select aria-label="Trạng thái chiến dịch" value={query.effectiveStatus} onChange={event=>filter('effectiveStatus',event.target.value as CampaignEffectiveStatus|'')}><option value="">Tất cả trạng thái</option>{Object.entries(campaignStatusLabels).map(([status,label])=><option key={status} value={status}>{label}</option>)}</select>
      <select aria-label="Loại chiến dịch" value={query.type} onChange={event=>filter('type',event.target.value as CampaignType|'')}><option value="">Tất cả loại</option><option value="PRODUCT_LAUNCH">Ra mắt sản phẩm</option><option value="MINIGAME">Mini game</option></select>
    </div>
    {loading?<Loading/>:error?<><ErrorState message={error}/><div className="bo-empty-action"><button onClick={()=>setRefresh(current=>current+1)}>Thử lại</button></div></>:data&&<section className="bo-panel bo-table-panel">
      {!data.items.length?<Empty>{filtered?'Không tìm thấy chiến dịch phù hợp.':<>Chưa có chiến dịch nào.<br/>Tạo chiến dịch đầu tiên để lên lịch quảng bá sản phẩm trên BlueBook.</>}</Empty>:<div className="bo-table-wrap"><table className="bo-campaign-table"><thead><tr><th>Tên chiến dịch</th><th>Loại</th><th>Sản phẩm</th><th>Placement</th><th>Thời gian · UTC+7</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>
        {data.items.map(item=><tr key={item.id}>
          <td><Link className="bo-campaign-name" to={`/admin/campaigns/${item.id}`}>{item.name}</Link><small>{item.code}</small></td>
          <td>{campaignTypeLabels[item.type]}{item.type==='MINIGAME'&&<small>Quản lý: Sắp hỗ trợ</small>}</td>
          <td>{item.book?.title??(item.bookId?`Sách #${item.bookId}`:'—')}</td><td>{campaignPlacementLabels[item.placement]}<small><CampaignCreativeLabel campaign={item}/></small></td>
          <td><small>{campaignDate(item.startAt)}</small><small>→ {campaignDate(item.endAt)}</small></td>
          <td><StatusBadge status={campaignBadgeTone[item.effectiveStatus]}>{campaignStatusLabels[item.effectiveStatus]}</StatusBadge></td>
          <td><div className="bo-campaign-row-actions"><Link to={`/admin/campaigns/${item.id}`}>Chi tiết</Link>{opening===item.id?<small>Đang tải…</small>:<CampaignActions compact campaign={item} onEdit={()=>void edit(item)} onUpdated={()=>setRefresh(current=>current+1)}/>}</div></td>
        </tr>)}
      </tbody></table></div>}
      <Pagination page={data.page} total={data.total} limit={data.limit} onChange={page=>filter('page',page)}/>
    </section>}
    {!loading&&!error&&data&&!data.total&&!filtered&&<div className="bo-empty-action"><button className="bo-primary" onClick={()=>setCreate('choose')}><Plus/>Tạo chiến dịch đầu tiên</button></div>}
    {create==='choose'&&<Modal title="Bạn muốn tạo loại chiến dịch nào?" onClose={()=>setCreate(null)}>
      <div className="bo-campaign-type-options"><button onClick={()=>setCreate('form')}><BookOpen/><span><b>Ra mắt sản phẩm</b><small>Quảng bá một cuốn sách trước hoặc trong thời gian mở bán.</small></span></button>
        <button disabled><Gift/><span><b>Mini game <em>Sắp hỗ trợ</em></b><small>Sự kiện nhận thưởng Bluk.</small></span></button></div>
    </Modal>}
    {create==='form'&&<CampaignForm onClose={()=>setCreate(null)} onSaved={campaign=>{toast.success('Đã lưu bản nháp.');navigate(`/admin/campaigns/${campaign.id}`);}}/>}
    {editing&&<CampaignForm key={editing.id} campaign={editing} onClose={()=>setEditing(null)} onSaved={()=>{setEditing(null);toast.success('Đã lưu thay đổi.');setRefresh(current=>current+1);}}/>}
  </>;
}
