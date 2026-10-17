import { useEffect, useId, useRef, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import type { AuthorSummary } from '../../types/book';
import { adminApi } from '../api';
import { useSelectorPopup } from './useSelectorPopup';
import './selector-controls.css';

type Props = { value: AuthorSummary[]; onChange: (authors: AuthorSummary[]) => void; disabled?: boolean };
const normalized = (value:string) => value.trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('vi');

export function AuthorMultiSelect({ value, onChange, disabled }: Props) {
  const [query,setQuery]=useState(''),[options,setOptions]=useState<AuthorSummary[]>([]),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[active,setActive]=useState(0),[error,setError]=useState('');
  const [creating,setCreating]=useState(false);
  const creatingRef=useRef(false);
  const requestId=useRef(0),comboboxRef=useRef<HTMLDivElement>(null),inputRef=useRef<HTMLInputElement>(null);
  const id=useId(),listId=`${id}-options`,errorId=`${id}-error`;
  const activeId=open&&!disabled&&!creating&&!busy&&!error&&options[active]?`${listId}-${active}`:undefined;
  useSelectorPopup(comboboxRef,open,()=>setOpen(false),activeId);
  useEffect(()=>{const id=++requestId.current;const timer=window.setTimeout(()=>{setBusy(true);adminApi.searchAuthors(query,20).then(result=>{if(id===requestId.current){setOptions(result.items.filter(author=>!value.some(item=>item.id===author.id)));setActive(0)}}).catch(cause=>setError(cause.message)).finally(()=>{if(id===requestId.current)setBusy(false)})},220);return()=>window.clearTimeout(timer)},[query,value]);
  useEffect(()=>{if(disabled)setOpen(false)},[disabled]);
  const choose=(author:AuthorSummary)=>{if(!value.some(item=>item.id===author.id))onChange([...value,author]);setQuery('');inputRef.current?.focus();setOpen(false);setError('')};
  const canCreate=query.trim().length>=2&&!options.some(author=>normalized(author.name)===normalized(query));
  const create=async()=>{if(!canCreate||busy||disabled||creatingRef.current)return;creatingRef.current=true;setCreating(true);inputRef.current?.focus();setError('');try{const author=await adminApi.createAuthor({name:query});if(!author.is_active){setError('Tác giả này đang được lưu trữ. Hãy bật lại trong Quản lý tác giả.');return}choose(author)}catch(cause){setError((cause as Error).message)}finally{creatingRef.current=false;setCreating(false)}};
  const onKeyDown=(event:React.KeyboardEvent<HTMLInputElement>)=>{if(event.nativeEvent.isComposing)return;if(creating){if(event.key==='Enter')event.preventDefault();return;}if(event.key==='ArrowDown'){event.preventDefault();setOpen(true);setActive(index=>Math.max(0,Math.min(open?index+1:0,options.length-1)))}else if(event.key==='ArrowUp'){event.preventDefault();setOpen(true);setActive(index=>Math.max(index-1,0))}else if(event.key==='Enter'){event.preventDefault();if(!open)setOpen(true);else if(!busy&&!error&&options[active])choose(options[active]);else if(!options.length&&canCreate)void create()}else if(event.key==='Backspace'&&!query&&value.length)onChange(value.slice(0,-1))};
  return <div className="bo-author-field"><span id={`${id}-label`}>Tác giả</span>
    <div ref={comboboxRef} data-admin-selector="autocomplete" aria-busy={busy||creating||undefined} className={`bo-author-combobox ${open?'is-open':''}`} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setOpen(false)}} onClick={event=>{if(event.target===event.currentTarget&&!disabled)inputRef.current?.focus()}}>
      {value.map(author=><span className="bo-author-chip" key={author.id}>{author.name}<button type="button" disabled={disabled||creating} onClick={event=>{event.stopPropagation();onChange(value.filter(item=>item.id!==author.id))}} aria-label={`Bỏ ${author.name}`}><X/></button></span>)}
      <span className="bo-author-search"><Search/><input ref={inputRef} disabled={disabled} readOnly={creating} value={query} aria-labelledby={`${id}-label`} aria-describedby={error?errorId:undefined} onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)} onChange={event=>{setQuery(event.target.value);setActive(0);setBusy(true);setOpen(true);setError('')}} onKeyDown={onKeyDown} role="combobox" aria-expanded={open} aria-controls={open?listId:undefined} aria-activedescendant={activeId} aria-autocomplete="list" placeholder={value.length?'Thêm tác giả…':'Tìm hoặc tạo tác giả…'}/></span>
      {open&&<div className="bo-author-options" data-selector-scroll="">
        {(busy||creating)&&<p role="status">{creating?'Đang tạo tác giả…':'Đang tìm…'}</p>}
        <div id={listId} role="listbox" aria-label="Tác giả hiện có" aria-multiselectable="true" aria-busy={busy||undefined}>{!busy&&!creating&&!error&&options.map((author,index)=><button id={`${listId}-${index}`} type="button" role="option" tabIndex={-1} aria-selected={false} className={index===active?'is-active':''} key={author.id} onMouseDown={event=>event.preventDefault()} onClick={()=>choose(author)}><span className="bo-author-mini-avatar">{author.avatar_url?<img src={author.avatar_url} alt=""/>:author.name.charAt(0)}</span><span><b>{author.name}</b><small>Tác giả hiện có</small></span></button>)}</div>
        {!busy&&!creating&&canCreate&&<button type="button" className="bo-author-create" onMouseDown={event=>event.preventDefault()} onClick={()=>void create()}><Plus/><span><b>Tạo “{query.trim()}”</b><small>Thêm nhanh rồi chọn tác giả này</small></span></button>}
        {!busy&&!creating&&!options.length&&!canCreate&&!error&&<p>Nhập ít nhất 2 ký tự để tạo tác giả mới.</p>}
      </div>}
    </div>{error&&<small id={errorId} data-selector-error="" role="alert" className="bo-field-error">{error}</small>}
  </div>;
}
