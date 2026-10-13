import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Megaphone } from 'lucide-react';
import { adminApi } from '../api';
import { Modal } from './Common';
import { CampaignBookPicker } from './CampaignBookPicker';
import { canEnableReminder, campaignDraftError, campaignError, campaignPayload, initialCampaignDraft, type CampaignDraft } from '../campaignPresentation';
import type { Campaign, CampaignCreative, CreateCampaignPayload } from '../types';

function Section({title,children}:{title:string;children:ReactNode}) {
  return <section className="bo-promotion-section"><header><Megaphone/><b>{title}</b></header>{children}</section>;
}

export function CampaignForm({campaign,onClose,onSaved}:{campaign?:Campaign;onClose:()=>void;onSaved:(campaign:Campaign)=>void}) {
  const [draft,setDraft]=useState(()=>initialCampaignDraft(campaign));
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  const submitting=useRef(false);
  const active=campaign?.effectiveStatus==='ACTIVE';
  const fullIdentity=!campaign||campaign.effectiveStatus==='DRAFT';
  const [creatives,setCreatives]=useState<CampaignCreative[]>([]);
  const [catalogLoading,setCatalogLoading]=useState(true),[catalogError,setCatalogError]=useState('');
  const [catalogRefresh,setCatalogRefresh]=useState(0);
  useEffect(()=>{
    let live=true;setCatalogLoading(true);setCatalogError('');setCreatives([]);
    adminApi.campaignCreatives({type:'PRODUCT_LAUNCH',placement:draft.placement,bookId:draft.book?.id})
      .then(items=>{if(live)setCreatives(items);})
      .catch(cause=>{if(live)setCatalogError(campaignError(cause));})
      .finally(()=>{if(live)setCatalogLoading(false);});
    return ()=>{live=false;};
  },[draft.placement,draft.book?.id,catalogRefresh]);
  const selectedCreative=creatives.find(item=>item.key===draft.creativeKey);
  const update=<K extends keyof CampaignDraft>(key:K,value:CampaignDraft[K])=>setDraft(current=>({...current,[key]:value}));
  const save=async(event:React.FormEvent)=>{
    event.preventDefault();if(submitting.current)return;
    const message=campaignDraftError(draft,campaign);if(message){setError(message);return;}
    if(!active&&(catalogLoading||catalogError||!selectedCreative||selectedCreative.compatible===false)) {
      setError(catalogError||selectedCreative?.incompatibilityReason||'Vui lòng chọn creative được hỗ trợ từ danh mục.');return;
    }
    submitting.current=true;setBusy(true);setError('');
    try {
      const payload=campaignPayload(draft,campaign);
      const saved=campaign?await adminApi.updateCampaign(campaign.id,payload):await adminApi.createCampaign(payload as CreateCampaignPayload);
      onSaved(saved);
    }catch(cause){setError(campaignError(cause));}
    finally{submitting.current=false;setBusy(false);}
  };
  return <Modal wide busy={busy} title={campaign?'Chỉnh sửa chiến dịch':'Tạo chiến dịch ra mắt sản phẩm'} onClose={onClose}>
    <form className="bo-form bo-campaign-form" onSubmit={save} noValidate>
      {active&&<p className="bo-campaign-note">Chiến dịch đang diễn ra. Bạn chỉ có thể sửa tên và thời gian kết thúc; sản phẩm, lịch bắt đầu và creative được giữ nguyên.</p>}
      <fieldset disabled={busy}>
        <Section title="Thông tin chiến dịch">
          <div className="bo-form-grid"><label>Tên chiến dịch *<input maxLength={180} value={draft.name} onChange={event=>update('name',event.target.value)} placeholder="Alice Launch 2026"/></label>
            <label>Mã chiến dịch *<input maxLength={100} disabled={!fullIdentity} value={draft.code} onChange={event=>update('code',event.target.value.toUpperCase())} placeholder="ALICE_LAUNCH_2026"/></label></div>
          <div className="bo-form-grid"><label>Thời gian bắt đầu *<input type="datetime-local" disabled={active} value={draft.startAt} onChange={event=>update('startAt',event.target.value)}/><small>Giờ Việt Nam (UTC+7)</small></label>
            <label>Thời gian kết thúc *<input type="datetime-local" value={draft.endAt} onChange={event=>update('endAt',event.target.value)}/><small>Giờ Việt Nam (UTC+7)</small></label></div>
        </Section>
        <Section title="Sản phẩm">
          <CampaignBookPicker value={draft.book} disabled={active||busy} onChange={book=>setDraft(current=>({...current,book,reminderEnabled:canEnableReminder(book)?current.reminderEnabled:false}))}/>
          <p className="bo-campaign-note">Ngày mở bán thuộc dữ liệu sách. Lịch chiến dịch chỉ quyết định thời gian quảng bá.</p>
        </Section>
        <Section title="Vị trí hiển thị và creative"><div className="bo-form-grid">
          <label>Vị trí hiển thị *<select value={draft.placement} disabled><option value="HOME_CINEMATIC">Home Cinematic</option></select></label>
          <label>Creative *<select value={draft.creativeKey} disabled={active||!draft.book||catalogLoading||!!catalogError} onChange={event=>update('creativeKey',event.target.value)}>
            <option value="">{catalogLoading?'Đang tải creative…':'Chọn creative'}</option>
            {creatives.map(item=><option key={item.key} value={item.key} disabled={item.compatible===false}>{item.label} · {item.compatibilityMode}{item.incompatibilityReason?` · ${item.incompatibilityReason}`:''}</option>)}
            {draft.creativeKey&&!selectedCreative&&!catalogLoading&&!catalogError&&<option value={draft.creativeKey} disabled>{draft.creativeKey} · Creative không còn được hỗ trợ</option>}
          </select></label>
        </div>
          {creatives.map(item=><p className="bo-campaign-note" key={item.key}><b>{item.label}</b> · {item.compatibilityMode}<br/>{item.description}{item.incompatibilityReason&&<><br/>{item.incompatibilityReason}</>}{item.compatibilityStatus==='NOT_IMPLEMENTED'&&<><br/>Chưa xác minh tương thích tự động. Admin cần xác nhận sản phẩm là đúng ấn bản dành cho creative này.</>}</p>)}
          {catalogError&&<div role="alert">{catalogError} <button type="button" onClick={()=>setCatalogRefresh(value=>value+1)}>Thử lại</button></div>}
        </Section>
        <Section title="Nhắc mở bán"><label className="bo-toggle"><input type="checkbox" checked={draft.reminderEnabled}
          disabled={active||(!canEnableReminder(draft.book)&&!draft.reminderEnabled)} onChange={event=>update('reminderEnabled',event.target.checked)}/><span/><b>Cho phép “Nhắc tôi khi mở bán”</b></label>
          {!canEnableReminder(draft.book)&&<p className="bo-campaign-note">{draft.book?'Sách chưa có lịch mở bán phù hợp để nhận lời nhắc mới. Chỉnh lịch tại Quản lý sách nếu cần.':'Chọn sách có lịch mở bán trong tương lai để bật lời nhắc.'}</p>}
          <p className="bo-campaign-note">Hủy hoặc kết thúc chiến dịch không xóa lời nhắc đã đăng ký.</p>
        </Section>
      </fieldset>
      {error&&<div className="bo-form-error" role="alert">{error}</div>}
      <div className="bo-modal-actions"><button type="button" disabled={busy} onClick={onClose}>Quay lại</button><button className="bo-primary" disabled={busy||(!active&&(catalogLoading||!!catalogError||!selectedCreative||selectedCreative.compatible===false))}>{busy?'Đang lưu…':campaign?'Lưu thay đổi':'Lưu bản nháp'}</button></div>
    </form>
  </Modal>;
}
