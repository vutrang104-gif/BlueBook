import { useEffect, useRef, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import type { AuthorSummary } from '../../types/book';
import { adminApi } from '../api';

type Props = { value: AuthorSummary[]; onChange: (authors: AuthorSummary[]) => void; disabled?: boolean };
const normalized = (value:string) => value.trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('vi');

export function AuthorMultiSelect({ value, onChange, disabled }: Props) {
  const [query,setQuery]=useState(''),[options,setOptions]=useState<AuthorSummary[]>([]),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[active,setActive]=useState(0),[error,setError]=useState('');
  const requestId=useRef(0),comboboxRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{const id=++requestId.current;const timer=window.setTimeout(()=>{setBusy(true);adminApi.searchAuthors(query,20).then(result=>{if(id===requestId.current){setOptions(result.items.filter(author=>!value.some(item=>item.id===author.id)));setActive(0)}}).catch(cause=>setError(cause.message)).finally(()=>{if(id===requestId.current)setBusy(false)})},220);return()=>window.clearTimeout(timer)},[query,value]);
  useEffect(()=>{const closeOnOutsidePointer=(event:PointerEvent)=>{if(!comboboxRef.current?.contains(event.target as Node))setOpen(false)};document.addEventListener('pointerdown',closeOnOutsidePointer);return()=>document.removeEventListener('pointerdown',closeOnOutsidePointer)},[]);
  const choose=(author:AuthorSummary)=>{if(!value.some(item=>item.id===author.id))onChange([...value,author]);setQuery('');setOpen(false);setError('')};
  const canCreate=query.trim().length>=2&&!options.some(author=>normalized(author.name)===normalized(query));
  const create=async()=>{if(!canCreate)return;setBusy(true);setError('');try{const author=await adminApi.createAuthor({name:query});if(!author.is_active){setError('Tác giả này đang được lưu trữ. Hãy bật lại trong Quản lý tác giả.');return}choose(author)}catch(cause){setError((cause as Error).message)}finally{setBusy(false)}};
  const onKeyDown=(event:React.KeyboardEvent<HTMLInputElement>)=>{if(event.key==='ArrowDown'){event.preventDefault();setOpen(true);setActive(index=>Math.min(index+1,options.length-1))}else if(event.key==='ArrowUp'){event.preventDefault();setActive(index=>Math.max(index-1,0))}else if(event.key==='Enter'&&open){event.preventDefault();if(options[active])choose(options[active]);else if(canCreate)void create()}else if(event.key==='Escape')setOpen(false);else if(event.key==='Backspace'&&!query&&value.length)onChange(value.slice(0,-1))};
  return <label className="bo-author-field">Tác giả
    <div ref={comboboxRef} className={`bo-author-combobox ${open?'is-open':''}`} onClick={()=>!disabled&&setOpen(true)}>
      {value.map(author=><span className="bo-author-chip" key={author.id}>{author.name}<button type="button" disabled={disabled} onClick={event=>{event.stopPropagation();onChange(value.filter(item=>item.id!==author.id))}} aria-label={`Bỏ ${author.name}`}><X/></button></span>)}
      <span className="bo-author-search"><Search/><input disabled={disabled} value={query} onFocus={()=>setOpen(true)} onChange={event=>{setQuery(event.target.value);setOpen(true);setError('')}} onKeyDown={onKeyDown} role="combobox" aria-expanded={open} aria-controls="author-options" aria-autocomplete="list" placeholder={value.length?'Thêm tác giả…':'Tìm hoặc tạo tác giả…'}/></span>
      {open&&<div className="bo-author-options" id="author-options" role="listbox">
        {busy&&<p>Đang tìm…</p>}
        {!busy&&options.map((author,index)=><button type="button" role="option" aria-selected={index===active} className={index===active?'is-active':''} key={author.id} onMouseDown={event=>event.preventDefault()} onClick={()=>choose(author)}><span className="bo-author-mini-avatar">{author.avatar_url?<img src={author.avatar_url} alt=""/>:author.name.charAt(0)}</span><span><b>{author.name}</b><small>Tác giả hiện có</small></span></button>)}
        {!busy&&canCreate&&<button type="button" className="bo-author-create" onMouseDown={event=>event.preventDefault()} onClick={()=>void create()}><Plus/><span><b>Tạo “{query.trim()}”</b><small>Thêm nhanh rồi chọn tác giả này</small></span></button>}
        {!busy&&!options.length&&!canCreate&&<p>Nhập ít nhất 2 ký tự để tạo tác giả mới.</p>}
      </div>}
    </div>{error&&<small className="bo-field-error">{error}</small>}
  </label>;
}
