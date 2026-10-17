import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { adminApi } from '../api';
import type { AdminBook, CampaignBook, Page } from '../types';
import { bookReleaseLabel, campaignError } from '../campaignPresentation';
import { CampaignBookSummary } from './CampaignBookSummary';
import './selector-controls.css';

export function CampaignBookPicker({value,onChange,disabled=false}:{value:CampaignBook|null;onChange:(book:CampaignBook)=>void;disabled?:boolean}) {
  const [query,setQuery]=useState(''),[page,setPage]=useState(1),[result,setResult]=useState<Page<AdminBook>|null>(null);
  const [loading,setLoading]=useState(!disabled),[error,setError]=useState(''),[retry,setRetry]=useState(0);
  useEffect(()=>{
    if(disabled) return;
    let live=true;
    setLoading(true);setError('');
    const timer=window.setTimeout(()=>{
      adminApi.books({q:query,page,limit:8}).then(data=>{if(live)setResult(data);})
        .catch(cause=>{if(live)setError(campaignError(cause));}).finally(()=>{if(live)setLoading(false);});
    },query?220:0);
    return ()=>{live=false;window.clearTimeout(timer);};
  },[query,page,disabled,retry]);
  return <div data-admin-selector="list" className="bo-promotion-target">
    {value&&<CampaignBookSummary book={value}/>}
    {!disabled&&<><div className="bo-promotion-search"><Search/><input aria-label="Tìm sách cho chiến dịch" placeholder="Tìm tên sách, tác giả…" value={query} onKeyDown={event=>{if(event.key==='Enter'&&!event.nativeEvent.isComposing)event.preventDefault()}} onChange={event=>{setQuery(event.target.value);setPage(1);}}/></div>
      <div className="bo-promotion-options bo-campaign-book-options" aria-busy={loading}>
        {loading?<p>Đang tìm sách…</p>:error?<div role="alert"><p>{error}</p><button type="button" onClick={()=>setRetry(current=>current+1)}>Thử lại</button></div>:result?.items.length?result.items.map(book=>
          <button type="button" key={book.id} aria-pressed={book.id===value?.id} onClick={()=>onChange(book)}>
            <span><b>{book.title}</b><small>{bookReleaseLabel(book)} · {book.is_active?'Đang hiển thị':'Đã tắt'} · {book.stock} cuốn</small></span><strong>{book.id===value?.id?'Đã chọn':'Chọn'}</strong>
          </button>):<p>Không tìm thấy sách phù hợp.</p>}
      </div>
      {!loading&&!error&&result&&result.total>result.limit&&<div className="bo-campaign-picker-pages"><button type="button" disabled={page<=1} onClick={()=>setPage(current=>current-1)}>Trước</button><small>Trang {page} / {Math.ceil(result.total/result.limit)}</small><button type="button" disabled={page*result.limit>=result.total} onClick={()=>setPage(current=>current+1)}>Sau</button></div>}
    </>}
  </div>;
}
