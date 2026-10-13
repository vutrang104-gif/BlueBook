import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useToast } from '../../components/Toast';
import { adminApi } from '../api';
import { ErrorState, Loading, PageHeader, StatusBadge } from '../components/Common';
import { CampaignActions } from '../components/CampaignActions';
import { CampaignBookSummary } from '../components/CampaignBookSummary';
import { CampaignForm } from '../components/CampaignForm';
import { CampaignCreativeLabel } from '../components/CampaignCreativeLabel';
import { campaignBadgeTone, campaignDate, campaignError, campaignPlacementLabels, campaignStatusLabels, campaignTypeLabels } from '../campaignPresentation';
import type { Campaign } from '../types';
import '../campaigns.css';

export function CampaignDetailPage() {
  const {id}=useParams(),campaignId=Number(id),toast=useToast();
  const [campaign,setCampaign]=useState<Campaign|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
  const [refresh,setRefresh]=useState(0),[editing,setEditing]=useState(false);
  useEffect(()=>{
    let live=true;setCampaign(null);setLoading(true);setError('');setEditing(false);
    if(!Number.isInteger(campaignId)||campaignId<1){setError('Mã chiến dịch không hợp lệ.');setLoading(false);return;}
    adminApi.getCampaign(campaignId).then(result=>{if(live)setCampaign(result);})
      .catch(cause=>{if(live)setError(campaignError(cause));}).finally(()=>{if(live)setLoading(false);});
    return ()=>{live=false;};
  },[campaignId,refresh]);
  const updated=(next:Campaign)=>setCampaign(next);
  return <div className="bo-detail-page bo-campaign-detail">
    <Link className="bo-back-link" to="/admin/campaigns"><ArrowLeft/>Quay lại chiến dịch</Link>
    {loading?<Loading/>:error?<><ErrorState message={error}/><button onClick={()=>setRefresh(current=>current+1)}>Thử lại</button></>:campaign&&<>
      <PageHeader eyebrow="CHIẾN DỊCH" title={campaign.name} description={`${campaign.code} · ${campaignTypeLabels[campaign.type]}`}
        action={<CampaignActions key={campaign.id} campaign={campaign} onEdit={()=>setEditing(true)} onUpdated={updated}/>}/>
      <section className="bo-panel"><div className="bo-panel-head"><h2>Thông tin chiến dịch</h2><StatusBadge status={campaignBadgeTone[campaign.effectiveStatus]}>{campaignStatusLabels[campaign.effectiveStatus]}</StatusBadge></div>
        <dl className="bo-campaign-facts"><div><dt>Mã chiến dịch</dt><dd>{campaign.code}</dd></div><div><dt>Loại</dt><dd>{campaignTypeLabels[campaign.type]}</dd></div>
          <div><dt>Trạng thái quản trị</dt><dd>{({DRAFT:'Bản nháp',PUBLISHED:'Đã xuất bản',CANCELLED:'Đã hủy',ARCHIVED:'Đã lưu trữ'})[campaign.managementStatus]}</dd></div><div><dt>Trạng thái hiện tại</dt><dd>{campaignStatusLabels[campaign.effectiveStatus]}</dd></div>
          <div><dt>Bắt đầu · giờ Việt Nam</dt><dd>{campaignDate(campaign.startAt)}</dd></div><div><dt>Kết thúc · giờ Việt Nam</dt><dd>{campaignDate(campaign.endAt)}</dd></div>
          <div><dt>Vị trí hiển thị</dt><dd>{campaignPlacementLabels[campaign.placement]}</dd></div><div><dt>Creative</dt><dd><CampaignCreativeLabel campaign={campaign}/></dd></div>
          <div><dt>Nhắc mở bán</dt><dd>{campaign.reminderEnabled?'Đã bật':'Đã tắt'}</dd></div><div><dt>Người tạo</dt><dd>Admin #{campaign.createdBy}</dd></div>
          <div><dt>Đã tạo</dt><dd>{campaignDate(campaign.createdAt)}</dd></div><div><dt>Cập nhật</dt><dd>{campaignDate(campaign.updatedAt)}</dd></div>
        </dl><p className="bo-campaign-note">Thời gian hiển thị theo Việt Nam (UTC+7). Trạng thái chiến dịch do backend xác định; không thay đổi lịch mở bán của sách.</p>
      </section>
      {campaign.type==='PRODUCT_LAUNCH'&&<section className="bo-panel"><div className="bo-panel-head"><h2>Sản phẩm và lịch mở bán</h2></div>{campaign.book?<CampaignBookSummary book={campaign.book}/>:<p>Chưa có thông tin sản phẩm.</p>}</section>}
      {campaign.type==='MINIGAME'&&<section className="bo-panel"><p className="bo-copy">Quản lý Mini game sắp được hỗ trợ. Phase này chỉ quản lý chiến dịch ra mắt sản phẩm.</p></section>}
      {Object.keys(campaign.displayConfig).length>0&&<section className="bo-panel"><h2>Display config hiện có</h2><pre className="bo-campaign-config">{JSON.stringify(campaign.displayConfig,null,2)}</pre><p className="bo-campaign-note">Hiển thị để kiểm tra dữ liệu; chưa có field creative được chỉnh sửa trong Phase 2A.</p></section>}
      {editing&&<CampaignForm key={campaign.id} campaign={campaign} onClose={()=>setEditing(false)} onSaved={next=>{updated(next);setEditing(false);toast.success('Đã lưu thay đổi.');}}/>}
    </>}
  </div>;
}
