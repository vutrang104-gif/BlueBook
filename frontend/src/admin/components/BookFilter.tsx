import { Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { adminApi } from '../api';
import { useSelectorPopup } from './useSelectorPopup';
import './selector-controls.css';

type Option={id:number;title:string};
export function BookFilter({value,onChange}:{value:Option|null;onChange:(book:Option|null)=>void}){
  const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[options,setOptions]=useState<Option[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[active,setActive]=useState(0);
  const root=useRef<HTMLDivElement>(null),request=useRef(0),listId=useId();
  const inputRef=useRef<HTMLInputElement>(null);
  const activeId=open&&!loading&&(active===0||(!error&&options[active-1]))?`${listId}-${active}`:undefined;
  useSelectorPopup(root,open,()=>setOpen(false),activeId);
  useEffect(()=>{
    const id=++request.current;if(!open)return;
    setLoading(true);setError('');
    const timer=window.setTimeout(()=>{adminApi.books({q:query,page:1,limit:20}).then(result=>{if(id===request.current){setOptions(result.items);setActive(0)}}).catch(cause=>{if(id===request.current)setError(cause.message)}).finally(()=>{if(id===request.current)setLoading(false)})},220);
    return()=>{window.clearTimeout(timer);if(request.current===id)request.current++};
  },[open,query]);
  const choose=(book:Option|null)=>{onChange(book);setQuery('');inputRef.current?.focus();setOpen(false)};
  return <div ref={root} data-admin-selector="autocomplete" className="bo-book-filter bo-author-combobox" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setOpen(false)}}>
    <span className="bo-author-search"><Search/><input ref={inputRef} aria-label="Lọc theo sản phẩm" role="combobox" aria-expanded={open} aria-controls={open?listId:undefined} aria-autocomplete="list" aria-activedescendant={activeId} aria-describedby={error&&open?`${listId}-error`:undefined} value={open?query:value?.title||''} placeholder="Tất cả sản phẩm" onFocus={()=>{setQuery('');setActive(0);setOpen(true)}} onClick={()=>{if(!open){setQuery('');setActive(0);setOpen(true)}}} onChange={event=>{setQuery(event.target.value);setActive(0);setLoading(true);setOpen(true)}} onKeyDown={event=>{
      if(event.nativeEvent.isComposing)return;
      if(event.key==='Escape'){setOpen(false);event.stopPropagation()}
      else if(event.key==='ArrowDown'){event.preventDefault();setOpen(true);setActive(index=>!open||loading||error?0:Math.min(index+1,options.length))}
      else if(event.key==='ArrowUp'){event.preventDefault();setActive(index=>Math.max(index-1,0))}
      else if(event.key==='Enter'){event.preventDefault();if(!open)setOpen(true);else if(!loading){if(active===0)choose(null);else if(!error&&options[active-1])choose(options[active-1])}}
      else if(event.key==='Tab')setOpen(false);
    }}/></span>
    {value&&<button type="button" className="bo-filter-clear" aria-label="Bỏ lọc sản phẩm" onClick={()=>choose(null)}><X size={14}/></button>}
    {open&&<div id={listId} className="bo-author-options" data-selector-scroll="" role="listbox" aria-label="Sản phẩm" aria-busy={loading||undefined}>
      <button id={`${listId}-0`} type="button" role="option" tabIndex={-1} aria-selected={!value} className={active===0?'is-active':''} onMouseDown={event=>event.preventDefault()} onClick={()=>choose(null)}>Tất cả sản phẩm</button>
      {loading?<p role="status">Đang tìm…</p>:error?<p id={`${listId}-error`} data-selector-error="" role="alert">{error}</p>:options.map((book,index)=><button id={`${listId}-${index+1}`} type="button" role="option" tabIndex={-1} aria-selected={value?.id===book.id} className={active===index+1?'is-active':''} key={book.id} onMouseDown={event=>event.preventDefault()} onClick={()=>choose(book)}><span><b>{book.title}</b><small>#{book.id}</small></span></button>)}
      {!loading&&!error&&!options.length&&<p>Không tìm thấy sản phẩm.</p>}
    </div>}
  </div>;
}
