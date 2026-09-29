import { Search, X } from 'lucide-react';
import type { PromotionTarget } from '../types';

export function PromotionTargetSelect({label,placeholder,options,value,onChange,query,onQuery,loading=false}:{label:string;placeholder:string;options:PromotionTarget[];value:PromotionTarget[];onChange:(value:PromotionTarget[])=>void;query:string;onQuery:(value:string)=>void;loading?:boolean}){
  const selected=new Set(value.map(item=>item.id));
  const available=options.filter(item=>!selected.has(item.id));
  return <div className="bo-promotion-target"><b>{label} *</b><div className="bo-promotion-chips">{value.map(item=><span key={item.id}>{item.title||item.name}<button type="button" aria-label={`Bỏ ${item.title||item.name}`} onClick={()=>onChange(value.filter(selectedItem=>selectedItem.id!==item.id))}><X/></button></span>)}</div><div className="bo-promotion-target-results"><div className="bo-promotion-search"><Search/><input value={query} onChange={event=>onQuery(event.target.value)} placeholder={placeholder}/></div><div className="bo-promotion-options">{loading?<p>Đang tìm…</p>:available.length?available.map(item=><button type="button" key={item.id} onClick={()=>onChange([...value,item])}><span><b>{item.title||item.name}</b><small>#{item.id}{item.slug?` · ${item.slug}`:''}{item.isActive?'':' · Đã tắt'}</small></span><strong>Chọn</strong></button>):<p>Không tìm thấy lựa chọn phù hợp.</p>}</div></div></div>;
}
