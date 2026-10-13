import { useRef, useState } from 'react';
import { Archive, Ban, CircleStop, Pencil, Send } from 'lucide-react';
import { useToast } from '../../components/Toast';
import { adminApi } from '../api';
import type { Campaign } from '../types';
import { campaignActions, campaignError } from '../campaignPresentation';
import { Modal } from './Common';

type Transition='publish'|'end'|'cancel'|'archive';
export function CampaignActions({campaign,onEdit,onUpdated,compact=false}:{campaign:Campaign;onEdit:()=>void;onUpdated:(campaign:Campaign)=>void|Promise<void>;compact?:boolean}) {
  const toast=useToast();
  const [confirm,setConfirm]=useState<Transition|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const running=useRef(false),actions=campaignActions(campaign);
  const open=(action:Transition)=>{setError('');setConfirm(action);};
  const submit=async()=>{
    if(!confirm||running.current)return;
    running.current=true;setBusy(true);setError('');
    try {
      const next=await (confirm==='publish'?adminApi.publishCampaign(campaign.id):confirm==='end'?adminApi.endCampaign(campaign.id):confirm==='cancel'?adminApi.cancelCampaign(campaign.id):adminApi.archiveCampaign(campaign.id));
      toast.success(confirm==='publish'?'Đã xuất bản chiến dịch.':confirm==='end'?'Đã kết thúc chiến dịch.':confirm==='cancel'?'Đã hủy chiến dịch.':'Đã lưu trữ chiến dịch.');
      setConfirm(null);await onUpdated(next);
    }catch(cause){setError(campaignError(cause));}
    finally{running.current=false;setBusy(false);}
  };
  const controls=<>
    {actions.includes('end')&&<button className={compact?'bo-icon-button':undefined} aria-label="Kết thúc sớm" title="Kết thúc sớm" disabled={busy} onClick={()=>open('end')}><CircleStop/>{!compact&&'Kết thúc sớm'}</button>}
    {actions.includes('publish')&&<button className={compact?'bo-icon-button':'bo-primary'} aria-label="Xuất bản / Lên lịch" title="Xuất bản / Lên lịch" disabled={busy} onClick={()=>open('publish')}><Send/>{!compact&&'Xuất bản / Lên lịch'}</button>}
    {actions.includes('cancel')&&<button className={compact?'bo-icon-button':undefined} aria-label="Hủy chiến dịch" title="Hủy chiến dịch" disabled={busy} onClick={()=>open('cancel')}><Ban/>{!compact&&'Hủy chiến dịch'}</button>}
    {actions.includes('archive')&&<button className={compact?'bo-icon-button':undefined} aria-label="Lưu trữ" title="Lưu trữ" disabled={busy} onClick={()=>open('archive')}><Archive/>{!compact&&'Lưu trữ'}</button>}
  </>;
  return <>
    <div className={compact?'bo-actions':'bo-campaign-actions'}>
      {actions.includes('edit')&&<button className={compact?'bo-icon-button':''} aria-label="Sửa chiến dịch" title="Sửa chiến dịch" disabled={busy} onClick={onEdit}><Pencil/>{!compact&&'Sửa chiến dịch'}</button>}
      {controls}
    </div>
    {confirm&&<Modal busy={busy} title={confirm==='publish'?'Xuất bản chiến dịch?':confirm==='end'?'Kết thúc chiến dịch sớm?':confirm==='cancel'?'Hủy chiến dịch?':'Lưu trữ chiến dịch?'} onClose={()=>setConfirm(null)}>
      <p className="bo-copy"><b>{campaign.name}</b></p>
      <p className="bo-copy">{confirm==='publish'?'Chiến dịch sẽ xuất hiện tại vị trí quảng bá theo lịch đã đặt. Trạng thái mở bán của sách không thay đổi.':confirm==='end'?'Nội dung quảng bá sẽ ngừng xuất hiện ngay. Việc mở bán của sách và các lời nhắc đã đăng ký không bị thay đổi.':confirm==='cancel'?'Chiến dịch sẽ ngừng xuất hiện tại vị trí quảng bá. Trạng thái mở bán của sách và các lời nhắc đã đăng ký không bị thay đổi.':'Chiến dịch được lưu trữ để quản lý lịch sử, không bị xóa và không ảnh hưởng sách hoặc lời nhắc đã đăng ký.'}</p>
      {error&&<div className="bo-form-error" role="alert">{error}</div>}
      <div className="bo-modal-actions"><button disabled={busy} onClick={()=>setConfirm(null)}>{confirm==='cancel'||confirm==='end'?'Giữ chiến dịch':'Quay lại'}</button><button disabled={busy} className={confirm==='cancel'?'bo-warn-button':'bo-primary'} onClick={()=>void submit()}>{busy?'Đang xử lý…':confirm==='publish'?'Xuất bản / Lên lịch':confirm==='end'?'Kết thúc chiến dịch':confirm==='cancel'?'Hủy chiến dịch':'Lưu trữ'}</button></div>
    </Modal>}
  </>;
}
