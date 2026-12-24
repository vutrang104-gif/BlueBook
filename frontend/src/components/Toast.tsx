import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CheckCircle2, CircleAlert, Info, X } from 'lucide-react';

type Toast = {id:number; message:string; kind:'success'|'error'|'info'; leaving?:boolean};
const Context=createContext<{success:(message:string)=>void;error:(message:string)=>void;info:(message:string)=>void}|null>(null);
const presentation={success:{title:'Thành công',Icon:CheckCircle2},error:{title:'Không thể hoàn tất',Icon:CircleAlert},info:{title:'Thông tin',Icon:Info}};
export function ToastProvider({children}:{children:ReactNode}) {
 const [items,setItems]=useState<Toast[]>([]);
 const next=useRef(0);
 const timers=useRef(new Map<number,ReturnType<typeof setTimeout>>());
 const dismiss=useCallback((id:number)=>{
  clearTimeout(timers.current.get(id));
  setItems(current=>current.map(item=>item.id===id?{...item,leaving:true}:item));
  timers.current.set(id,setTimeout(()=>{timers.current.delete(id);setItems(current=>current.filter(item=>item.id!==id))},180));
 },[]);
 const show=useCallback((message:string,kind:Toast['kind'])=>{
  const id=++next.current;
  setItems(current=>{
   const kept=current.filter(item=>!item.leaving);
   if(kept.length>=2){
    const oldest=kept[0];
    clearTimeout(timers.current.get(oldest.id));
    timers.current.delete(oldest.id);
    return [...kept.slice(1),{id,message,kind}];
   }
   return [...current,{id,message,kind}];
  });
  timers.current.set(id,setTimeout(()=>dismiss(id),kind==='error'?4500:2800));
 },[dismiss]);
 useEffect(()=>()=>{timers.current.forEach(clearTimeout);timers.current.clear()},[]);
 const value=useMemo(()=>({success:(message:string)=>show(message,'success'),error:(message:string)=>show(message,'error'),info:(message:string)=>show(message,'info')}),[show]);
 return <Context.Provider value={value}>{children}<div className="toast-stack" aria-label="Thông báo">{items.map(item=>{
  const {title,Icon}=presentation[item.kind];
  return <div key={item.id} className={`app-toast ${item.kind}${item.leaving?' is-leaving':''}`} role={item.kind==='error'?'alert':'status'}><Icon className="app-toast-icon" size={18} aria-hidden="true"/><div className="app-toast-copy"><b>{title}</b><p>{item.message}</p></div><button disabled={item.leaving} aria-label="Đóng thông báo" onClick={()=>dismiss(item.id)}><X size={15}/></button></div>;
 })}</div></Context.Provider>;
}
export function useToast(){const value=useContext(Context);if(!value)throw new Error('ToastProvider missing');return value;}
