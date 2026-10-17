import { Search, X } from 'lucide-react';
import { useId, useRef } from 'react';
import type { PromotionTarget } from '../types';
import './selector-controls.css';

export function PromotionTargetSelect({label,placeholder,options,value,onChange,query,onQuery,loading=false,disabled=false}:{label:string;placeholder:string;options:PromotionTarget[];value:PromotionTarget[];onChange:(value:PromotionTarget[])=>void;query:string;onQuery:(value:string)=>void;loading?:boolean;disabled?:boolean}){
  const id=useId();
  const searchRef=useRef<HTMLInputElement>(null);
  const commit=(next:PromotionTarget[])=>{onChange(next);searchRef.current?.focus()};
  const selected=new Set(value.map(item=>item.id));
  const available=options.filter(item=>!selected.has(item.id));
  return <div data-admin-selector="list" className="bo-promotion-target"><b id={`${id}-label`}>{label} *</b><div className="bo-promotion-chips">{value.map(item=><span key={item.id}>{item.title||item.name}<button type="button" disabled={disabled} aria-label={`Bỏ ${item.title||item.name}`} onClick={()=>commit(value.filter(selectedItem=>selectedItem.id!==item.id))}><X/></button></span>)}</div><div className="bo-promotion-target-results"><div className="bo-promotion-search"><Search/><input ref={searchRef} aria-labelledby={`${id}-label`} disabled={disabled} value={query} onChange={event=>onQuery(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'&&!event.nativeEvent.isComposing)event.preventDefault()}} placeholder={placeholder}/></div><div className="bo-promotion-options" role="group" aria-labelledby={`${id}-label`} aria-busy={loading||undefined}>{loading?<p role="status">Đang tìm…</p>:available.length?available.map(item=><button type="button" disabled={disabled} key={item.id} onClick={()=>commit([...value,item])}><span><b>{item.title||item.name}</b><small>#{item.id}{item.slug?` · ${item.slug}`:''}{item.isActive?'':' · Đã tắt'}</small></span><strong>Chọn</strong></button>):<p role="status">Không tìm thấy lựa chọn phù hợp.</p>}</div></div></div>;
}
