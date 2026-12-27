import { useToast } from '../../components/Toast';
import { useEffect,useId,useRef,useState } from 'react';
import { BadgePercent,CalendarClock,Check,ChevronDown,FileText,Layers,Pencil,Plus,Power } from 'lucide-react';
import { adminApi } from '../api';
import { ActionMenu,Empty,ErrorState,Loading,Modal,money,PageHeader,Pagination,StatusBadge } from '../components/Common';
import { PromotionTargetSelect } from '../components/PromotionTargetSelect';
import type { AdminBook,AdminCategory,Promotion,PromotionDetail,PromotionDiscountType,PromotionScope,PromotionTarget,SavePromotionPayload } from '../types';

import type { VipTierCode } from '../../types/app';

const vipTiers: VipTierCode[] = ['MEMBER','SILVER','GOLD','PLATINUM'];
const vipTierLabels: Record<VipTierCode,string> = { MEMBER:'Member', SILVER:'Silver', GOLD:'Gold', PLATINUM:'Platinum' };
const selectedTiers = (item: Promotion) => item.eligibleVipTiers ?? (item.minimumVipTier ? vipTiers.slice(item.minimumVipTier.level) : []);

type Draft={id?:number;name:string;code:string;description:string;discountType:PromotionDiscountType;discountValue:string;maximumDiscount:string;minimumOrderAmount:string;usageLimitTotal:string;usageLimitPerUser:string;minimumVipTier:''|'SILVER'|'GOLD'|'PLATINUM';eligibleVipTiers:VipTierCode[];scope:PromotionScope;startAt:string;endAt:string;isActive:boolean;books:PromotionTarget[];categories:PromotionTarget[]};
const statusLabels={active:'Đang diễn ra',scheduled:'Sắp diễn ra',expired:'Hết hạn',disabled:'Đã tắt'};
const scopeLabels={order:'Toàn đơn',book:'Sách',category:'Thể loại'};
const vnDateTime=(date:Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).reduce((out,part)=>({...out,[part.type]:part.value}),{} as Record<string,string>);
const toLocalInput=(value:string|Date)=>{const p=vnDateTime(new Date(value));return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`};
const toIso=(value:string)=>new Date(`${value}:00+07:00`).toISOString();
const initialDraft=():Draft=>{const now=Date.now();return {name:'',code:'',description:'',discountType:'percentage',discountValue:'',maximumDiscount:'',minimumOrderAmount:'0',usageLimitTotal:'',usageLimitPerUser:'',minimumVipTier:'',eligibleVipTiers:[],scope:'order',startAt:toLocalInput(new Date(now)),endAt:toLocalInput(new Date(now+7*86400000)),isActive:false,books:[],categories:[]}};
const fromDetail=(item:PromotionDetail):Draft=>({id:item.id,name:item.name,code:item.code,description:item.description,discountType:item.discountType,discountValue:String(item.discountValue),maximumDiscount:item.maximumDiscount==null?'':String(item.maximumDiscount),minimumOrderAmount:String(item.minimumOrderAmount),usageLimitTotal:item.usageLimitTotal==null?'':String(item.usageLimitTotal),usageLimitPerUser:item.usageLimitPerUser==null?'':String(item.usageLimitPerUser),minimumVipTier:item.minimumVipTier?.code??'',eligibleVipTiers:selectedTiers(item),scope:item.scope,startAt:toLocalInput(item.startAt),endAt:toLocalInput(item.endAt),isActive:item.isActive,books:item.books,categories:item.categories});

export function PromotionsPage(){
  const toast=useToast();
  const [mutationError,setMutationError]=useState('');
  const [data,setData]=useState<Awaited<ReturnType<typeof adminApi.promotions>>|null>(null),[query,setQuery]=useState({q:'',scope:'',status:'',page:1}),[error,setError]=useState(''),[editing,setEditing]=useState<Draft|null>(null),[formError,setFormError]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState<Promotion|null>(null),[bookQuery,setBookQuery]=useState(''),[categoryQuery,setCategoryQuery]=useState(''),[bookOptions,setBookOptions]=useState<PromotionTarget[]>([]),[categories,setCategories]=useState<PromotionTarget[]>([]),[targetsLoading,setTargetsLoading]=useState(false);
  const listRequest=useRef(0),bookRequest=useRef(0);
  const load=()=>{const id=++listRequest.current;setError('');return adminApi.promotions({...query,limit:20}).then(result=>{if(id===listRequest.current)setData(result)}).catch(cause=>{if(id===listRequest.current)setError(cause.message)})};
  useEffect(()=>{const timer=window.setTimeout(()=>void load(),query.q?220:0);return()=>window.clearTimeout(timer)},[query.q,query.scope,query.status,query.page]);
  useEffect(()=>{adminApi.categories({limit:100}).then(page=>setCategories(page.items.map(categoryTarget))).catch(cause=>setError(cause.message))},[]);
  useEffect(()=>{if(!editing||editing.scope!=='book')return;const id=++bookRequest.current,timer=window.setTimeout(()=>{setTargetsLoading(true);adminApi.books({q:bookQuery,limit:20,page:1}).then(page=>{if(id===bookRequest.current)setBookOptions(page.items.map(bookTarget))}).catch(cause=>setFormError(cause.message)).finally(()=>{if(id===bookRequest.current)setTargetsLoading(false)})},200);return()=>window.clearTimeout(timer)},[editing?.scope,bookQuery]);
  const setFilter=(key:string,value:string|number)=>setQuery(current=>({...current,[key]:value,page:key==='page'?Number(value):1}));
  const openEdit=async(item:Promotion)=>{setBusy(true);setFormError('');try{setEditing(fromDetail(await adminApi.promotion(item.id)));setBookQuery('')}catch(cause){toast.error((cause as Error).message)}finally{setBusy(false)}};
  const updateDraft=<K extends keyof Draft>(key:K,value:Draft[K])=>setEditing(current=>current?{...current,[key]:value}:current);
  const changeScope=(scope:PromotionScope)=>setEditing(current=>current?{...current,scope,books:scope==='book'?current.books:[],categories:scope==='category'?current.categories:[]}:current);
  const validate=(draft:Draft)=>{if(!draft.name.trim())return'Tên chương trình không được để trống.';if(!draft.code.trim())return'Mã khuyến mãi không được để trống.';if(!/^[A-Za-z0-9_-]+$/.test(draft.code.trim()))return'Mã chỉ gồm chữ, số, dấu gạch ngang hoặc gạch dưới.';const value=Number(draft.discountValue);if(!(value>0))return'Giá trị giảm phải lớn hơn 0.';if(draft.discountType==='percentage'&&value>100)return'Phần trăm giảm không được vượt quá 100.';if(draft.discountType==='percentage'&&draft.maximumDiscount!==''&&!(Number(draft.maximumDiscount)>0))return'Giảm tối đa phải lớn hơn 0.';if(draft.usageLimitTotal!==''&&(!Number.isInteger(Number(draft.usageLimitTotal))||Number(draft.usageLimitTotal)<1))return'Tổng lượt sử dụng phải là số nguyên dương.';if(draft.usageLimitPerUser!==''&&(!Number.isInteger(Number(draft.usageLimitPerUser))||Number(draft.usageLimitPerUser)<1))return'Lượt sử dụng mỗi khách phải là số nguyên dương.';if(!(new Date(`${draft.startAt}:00+07:00`)<new Date(`${draft.endAt}:00+07:00`)))return'Thời gian kết thúc phải sau thời gian bắt đầu.';if(draft.scope==='book'&&!draft.books.length)return'Vui lòng chọn ít nhất một sách.';if(draft.scope==='category'&&!draft.categories.length)return'Vui lòng chọn ít nhất một thể loại.';return''};
  const payload=(draft:Draft):SavePromotionPayload=>({name:draft.name,code:draft.code,description:draft.description,discountType:draft.discountType,discountValue:Number(draft.discountValue),maximumDiscount:draft.discountType==='percentage'&&draft.maximumDiscount!==''?Number(draft.maximumDiscount):null,minimumOrderAmount:draft.minimumOrderAmount===''?0:Number(draft.minimumOrderAmount),usageLimitTotal:draft.usageLimitTotal===''?null:Number(draft.usageLimitTotal),usageLimitPerUser:draft.usageLimitPerUser===''?null:Number(draft.usageLimitPerUser),minimumVipTier:draft.minimumVipTier||null,eligibleVipTiers:draft.minimumVipTier?undefined:draft.eligibleVipTiers,scope:draft.scope,startAt:toIso(draft.startAt),endAt:toIso(draft.endAt),isActive:draft.isActive,bookIds:draft.scope==='book'?draft.books.map(item=>item.id):[],categoryIds:draft.scope==='category'?draft.categories.map(item=>item.id):[]});
  const showError = (message: string) => {
    setFormError(message);
    requestAnimationFrame(() => {
      document.querySelector('.bo-promotion-form [role="alert"]')?.scrollIntoView({block:'nearest'});
    });
  };
  const save=async(event:React.FormEvent)=>{event.preventDefault();if(!editing||busy)return;const message=validate(editing);if(message){showError(message);return}setBusy(true);setFormError('');try{if(editing.id)await adminApi.updatePromotion(editing.id,payload(editing));else await adminApi.createPromotion(payload(editing));setEditing(null);toast.success('Đã lưu khuyến mãi.');await load()}catch(cause){showError((cause as Error).message)}finally{setBusy(false)}};
  const toggle=async()=>{if(!confirm||busy)return;setBusy(true);try{await adminApi.setPromotionActive(confirm.id,!confirm.isActive);setConfirm(null);toast.success('Đã cập nhật trạng thái.');await load()}catch(cause){setMutationError((cause as Error).message)}finally{setBusy(false)}};
  return <><PageHeader eyebrow="KHUYẾN MÃI" title="Khuyến mãi" description="Quản lý mã giảm giá và phạm vi áp dụng." action={<button className="bo-primary" onClick={()=>{setEditing(initialDraft());setFormError('');setBookQuery('')}}><Plus/>Tạo khuyến mãi</button>}/>
    <div className="bo-toolbar"><input placeholder="Tìm theo tên hoặc mã..." value={query.q} onChange={event=>setFilter('q',event.target.value)}/><select value={query.scope} onChange={event=>setFilter('scope',event.target.value)}><option value="">Tất cả phạm vi</option><option value="order">Toàn đơn</option><option value="book">Sách</option><option value="category">Thể loại</option></select><select value={query.status} onChange={event=>setFilter('status',event.target.value)}><option value="">Tất cả trạng thái</option><option value="active">Đang diễn ra</option><option value="scheduled">Sắp diễn ra</option><option value="expired">Hết hạn</option><option value="disabled">Đã tắt</option></select></div>
    {error&&<ErrorState message={error}/>} {!data?<Loading/>:<section className="bo-panel bo-table-panel">{!data.items.length?<Empty>{query.q||query.scope||query.status?'Không tìm thấy khuyến mãi phù hợp.':'Chưa có khuyến mãi. Tạo khuyến mãi đầu tiên.'}</Empty>:<div className="bo-table-wrap"><table className="bo-promotion-table"><thead><tr><th>Tên chương trình</th><th>Mã</th><th>Mức giảm</th><th>Phạm vi</th><th>Hạng áp dụng</th><th>Đơn tối thiểu</th><th>Thời gian</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{data.items.map(item=><tr key={item.id} className={!item.isActive?'is-muted':''}><td><b>{item.name}</b><small>{item.description||`Khuyến mãi #${item.id}`}</small></td><td><code>{item.code}</code></td><td><b>{discountLabel(item)}</b></td><td>{scopeLabels[item.scope]}</td><td><em className={`bo-vip-tier ${item.minimumVipTier?.code.toLowerCase()||'member'}`}>{selectedTiers(item).length?selectedTiers(item).map(tier=>vipTierLabels[tier]).join(', '):'Tất cả hạng'}</em></td><td>{item.minimumOrderAmount?`Từ ${money.format(item.minimumOrderAmount)}`:'Không yêu cầu'}</td><td className="bo-promotion-dates"><small>{dateRange(item.startAt,item.endAt)}</small></td><td><StatusBadge status={`promotion-${item.status}`}>{statusLabels[item.status]}</StatusBadge></td><td><div className="bo-actions"><button className="bo-icon-button" title="Chỉnh sửa" disabled={busy} onClick={()=>void openEdit(item)}><Pencil/></button><ActionMenu><button onClick={()=>{setMutationError('');setConfirm(item)}}><Power/>{item.isActive?'Tắt khuyến mãi':'Bật khuyến mãi'}</button></ActionMenu></div></td></tr>)}</tbody></table></div>}<Pagination page={data.page} total={data.total} limit={data.limit} onChange={page=>setFilter('page',page)}/></section>}
    {data&&!data.items.length&&!query.q&&!query.scope&&!query.status&&<div className="bo-empty-action"><button className="bo-primary" onClick={()=>setEditing(initialDraft())}><Plus/>Tạo khuyến mãi đầu tiên</button></div>}
    {editing&&<Modal wide title={editing.id?'Chỉnh sửa khuyến mãi':'Tạo khuyến mãi'} onClose={()=>!busy&&setEditing(null)}><form className="bo-form bo-promotion-form" onSubmit={save}>
      <div className="bo-promotion-layout">
        <div className="bo-promotion-col">
          <FormSection icon={<FileText/>} title="Thông tin chung">
            <div className="bo-form-grid">
              <label>Tên chương trình *<input value={editing.name} onChange={event=>updateDraft('name',event.target.value)} placeholder="Ưu đãi sách Triết học tháng 10"/></label>
              <label>Mã khuyến mãi *<input className="bo-code-input" value={editing.code} onChange={event=>updateDraft('code',event.target.value.toUpperCase())} placeholder="TRIET20"/><small>Mã được hiển thị trong voucher và khi thanh toán.</small></label>
            </div>
            <label>Mô tả<textarea className="bo-textarea-compact" value={editing.description} onChange={event=>updateDraft('description',event.target.value)} placeholder="Mô tả ngắn về chương trình"/></label>
          </FormSection>
          <FormSection icon={<BadgePercent/>} title="Hình thức giảm & điều kiện">
            <div className="bo-choice-row"><Choice checked={editing.discountType==='percentage'} onChange={()=>updateDraft('discountType','percentage')}>Giảm theo phần trăm</Choice><Choice checked={editing.discountType==='fixed'} onChange={()=>{updateDraft('discountType','fixed');updateDraft('maximumDiscount','')}}>Giảm số tiền cố định</Choice></div>
            <div className="bo-form-grid">
              <label>Giá trị giảm *<div className="bo-suffix-input"><input type="number" min="0.01" max={editing.discountType==='percentage'?100:undefined} step="0.01" value={editing.discountValue} onChange={event=>updateDraft('discountValue',event.target.value)}/><span>{editing.discountType==='percentage'?'%':'đ'}</span></div></label>
              {editing.discountType==='percentage'&&<label>Giảm tối đa<div className="bo-suffix-input"><input type="number" min="0.01" step="0.01" value={editing.maximumDiscount} onChange={event=>updateDraft('maximumDiscount',event.target.value)}/><span>đ</span></div></label>}
            </div>
            <div className="bo-form-grid">
              <label>Đơn hàng tối thiểu<div className="bo-suffix-input"><input type="number" min="0" step="0.01" value={editing.minimumOrderAmount} onChange={event=>updateDraft('minimumOrderAmount',event.target.value)}/><span>đ</span></div><small>Để 0 nếu không yêu cầu.</small></label>
              <div className="bo-author-field"><b>Hạng thành viên áp dụng</b>
                <PromotionTierSelect value={editing.eligibleVipTiers} disabled={busy}
                  onChange={value=>setEditing(current=>current?{...current,minimumVipTier:'',eligibleVipTiers:value}:current)}/>
                <small>{editing.eligibleVipTiers.length>0&&editing.eligibleVipTiers.length<vipTiers.length?'Chỉ các hạng đã chọn được lưu và dùng mã. Kích hoạt lịch trước ít nhất 48 giờ để thông báo cho tất cả khách hàng.':'Voucher được tự động lưu và thông báo tới mọi khách hàng khi bắt đầu.'}</small>
              </div>
            </div>
          </FormSection>
        </div>
        <div className="bo-promotion-col">
          <FormSection icon={<Layers/>} title="Phạm vi & giới hạn">
            <div className="bo-choice-row bo-scope-row"><Choice checked={editing.scope==='order'} onChange={()=>changeScope('order')}>Toàn bộ đơn</Choice><Choice checked={editing.scope==='book'} onChange={()=>changeScope('book')}>Sách cụ thể</Choice><Choice checked={editing.scope==='category'} onChange={()=>changeScope('category')}>Thể loại</Choice></div>
            {editing.scope==='book'&&<PromotionTargetSelect disabled={busy} label="Áp dụng cho sách" placeholder="Tìm sách..." query={bookQuery} onQuery={setBookQuery} options={bookOptions} value={editing.books} onChange={value=>updateDraft('books',value)} loading={targetsLoading}/>}
            {editing.scope==='category'&&<PromotionTargetSelect disabled={busy} label="Áp dụng cho thể loại" placeholder="Tìm thể loại..." query={categoryQuery} onQuery={setCategoryQuery} options={categories.filter(item=>(item.name||'').toLocaleLowerCase('vi').includes(categoryQuery.trim().toLocaleLowerCase('vi')))} value={editing.categories} onChange={value=>updateDraft('categories',value)}/>}
            <div className="bo-form-grid">
              <label>Tổng lượt dùng<input type="number" min="1" step="1" value={editing.usageLimitTotal} onChange={event=>updateDraft('usageLimitTotal',event.target.value)} placeholder="Không giới hạn"/></label>
              <label>Mỗi khách hàng<input type="number" min="1" step="1" value={editing.usageLimitPerUser} onChange={event=>updateDraft('usageLimitPerUser',event.target.value)} placeholder="Không giới hạn"/></label>
            </div>
          </FormSection>
          <FormSection icon={<CalendarClock/>} title="Thời gian & kích hoạt" meta="UTC+7">
            <div className="bo-form-grid">
              <label>Bắt đầu *<input type="datetime-local" value={editing.startAt} onChange={event=>updateDraft('startAt',event.target.value)}/></label>
              <label>Kết thúc *<input type="datetime-local" value={editing.endAt} onChange={event=>updateDraft('endAt',event.target.value)}/></label>
            </div>
            <label className="bo-toggle bo-promotion-toggle"><input type="checkbox" checked={editing.isActive} onChange={event=>updateDraft('isActive',event.target.checked)}/><span/><b>Kích hoạt khuyến mãi</b></label>
          </FormSection>
        </div>
      </div>
      {formError&&<div className="bo-form-error" role="alert">{formError}</div>}
      <div className="bo-modal-actions bo-promotion-footer"><button type="button" disabled={busy} onClick={()=>setEditing(null)}>Hủy</button><button className="bo-primary" disabled={busy}>{busy?'Đang lưu…':'Lưu khuyến mãi'}</button></div>
    </form></Modal>}
    {confirm&&<Modal title={confirm.isActive?'Tắt khuyến mãi?':'Bật khuyến mãi?'} onClose={()=>!busy&&setConfirm(null)}><p className="bo-copy"><b>{confirm.name}</b><span>{confirm.code}</span></p><p className="bo-copy">{confirm.isActive?'Mã sẽ không còn khả dụng cho tích hợp checkout trong tương lai. Dữ liệu chương trình vẫn được giữ nguyên.':'Trạng thái hiển thị sẽ tiếp tục phụ thuộc vào lịch bắt đầu và kết thúc.'}</p>{mutationError&&<div className="bo-form-error" role="alert">{mutationError}</div>}<div className="bo-modal-actions"><button disabled={busy} onClick={()=>setConfirm(null)}>Quay lại</button><button className={confirm.isActive?'bo-warn-button':'bo-primary'} disabled={busy} onClick={()=>void toggle()}>{confirm.isActive?'Xác nhận tắt':'Xác nhận bật'}</button></div></Modal>}
  </>;
}

const bookTarget=(book:AdminBook):PromotionTarget=>({id:book.id,title:book.title,price:book.price,isActive:book.is_active});
const categoryTarget=(category:AdminCategory):PromotionTarget=>({id:category.id,name:category.name,slug:category.slug,isActive:category.is_active});
const discountLabel=(item:Promotion)=>item.discountType==='fixed'?money.format(item.discountValue):`${item.discountValue}%${item.maximumDiscount?` · tối đa ${money.format(item.maximumDiscount)}`:''}`;
const dateRange=(start:string,end:string)=>`${new Date(start).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'})} – ${new Date(end).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'})}`;
function FormSection({icon,title,meta,children}:{icon:React.ReactNode;title:string;meta?:string;children:React.ReactNode}){return <section className="bo-promotion-section"><header><span className="bo-promotion-section-title">{icon}<b>{title}</b></span>{meta&&<small className="bo-promotion-meta">{meta}</small>}</header>{children}</section>}
function Choice({checked,onChange,children}:{checked:boolean;onChange:()=>void;children:React.ReactNode}){return <label className={`bo-choice ${checked?'is-selected':''}`}><input type="radio" checked={checked} onChange={onChange}/><span>{children}</span></label>}

function PromotionTierSelect({value,onChange,disabled}:{value:VipTierCode[];onChange:(value:VipTierCode[])=>void;disabled:boolean}) {
  const id=useId();
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const [open,setOpen]=useState(false);
  const [opensUp,setOpensUp]=useState(false);
  const all=value.length===0||value.length===vipTiers.length;
  const summary=all?'Tất cả hạng':vipTiers.filter(tier=>value.includes(tier)).map(tier=>vipTierLabels[tier]).join(', ');

  useEffect(()=>{
    if(!open)return;
    const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
    const escape=(event:KeyboardEvent)=>{
      if(event.key==='Escape'&&root.current?.contains(event.target as Node)){
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown',outside);
    window.addEventListener('keydown',escape,true);
    return ()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('keydown',escape,true);};
  },[open]);

  const toggle=()=>{
    if(!open&&trigger.current){
      const rect=trigger.current.getBoundingClientRect();
      const dialog=trigger.current.closest('.bo-modal')?.getBoundingClientRect();
      const below=(dialog?.bottom??window.innerHeight)-rect.bottom;
      const above=rect.top-(dialog?.top??0);
      setOpensUp(below<220&&above>below);
    }
    setOpen(current=>!current);
  };

  return <div ref={root} className="bo-tier-select" onBlur={event=>{if(event.relatedTarget&&!event.currentTarget.contains(event.relatedTarget))setOpen(false);}}>
    <button ref={trigger} type="button" className="bo-tier-trigger" aria-label={`Hạng thành viên áp dụng: ${summary}`} aria-expanded={open} aria-controls={id} disabled={disabled} onClick={toggle}>
      <span title={summary}>{summary}</span><ChevronDown aria-hidden="true"/>
    </button>
    {open&&<div id={id} className="bo-tier-options" data-opens-up={opensUp} role="group" aria-label="Chọn hạng thành viên">
      <button type="button" aria-pressed={all} disabled={disabled} onClick={()=>{onChange([]);trigger.current?.focus();setOpen(false);}}>
        <span className="bo-tier-check">{all&&<Check aria-hidden="true"/>}</span>Tất cả hạng
      </button>
      {vipTiers.map(tier=><button type="button" key={tier} role="checkbox" aria-checked={value.includes(tier)} disabled={disabled}
        onClick={()=>onChange(value.includes(tier)?value.filter(item=>item!==tier):[...value,tier])}>
        <span className="bo-tier-check">{value.includes(tier)&&<Check aria-hidden="true"/>}</span>{vipTierLabels[tier]}
      </button>)}
    </div>}
  </div>;
}
