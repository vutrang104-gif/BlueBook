import { useToast } from './Toast';
import { CheckCircle2, MessageSquare, Pencil, Star, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api';
import type { Order, Review, ReviewPage, ReviewState, User } from '../types/app';

export function Stars({value,input=false,onChange}:{value:number;input?:boolean;onChange?:(value:number)=>void}) {
  return <div className={`review-stars${input?' is-input':''}`} role={input?'radiogroup':undefined} aria-label={input?'Chọn số sao':`${value} trên 5 sao`}>{[1,2,3,4,5].map(star=>input?<button key={star} type="button" role="radio" aria-checked={value===star} aria-label={`${star} sao`} onClick={()=>onChange?.(star)}><Star className={star<=value?'filled':''}/></button>:<Star key={star} className={star<=Math.round(value)?'filled':''}/>)}</div>;
}

function Editor({bookId,initial,onSaved,onCancel}:{bookId:number;initial?:Review|null;onSaved:(review:Review)=>void;onCancel:()=>void}) {
  const toast=useToast();
  const [rating,setRating]=useState(initial?.rating||0),[comment,setComment]=useState(initial?.comment||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const submit=async()=>{if(initial&&!initial.canEdit)return; if(!rating)return setError('Vui lòng chọn từ 1 đến 5 sao');setBusy(true);setError('');try{const saved=initial?await api.updateReview(initial.id,rating,comment):await api.createReview(bookId,rating,comment);toast.success('Đã lưu đánh giá.');onSaved(saved)}catch(reason){setError(reason instanceof Error?reason.message:'Không thể lưu đánh giá')}finally{setBusy(false)}};
  return <div className="review-editor"><Stars value={rating} input onChange={setRating}/><textarea maxLength={1000} value={comment} onChange={event=>setComment(event.target.value)} placeholder="Chia sẻ cảm nhận của bạn (không bắt buộc)"/><small>{comment.length}/1000</small>{error&&<div className="form-error">{error}</div>}<div><button className="primary-button" disabled={busy} onClick={()=>void submit()}>{busy?'Đang lưu…':initial?'Lưu thay đổi':'Đăng đánh giá'}</button><button className="secondary-button" onClick={onCancel}>Hủy</button></div></div>;
}

export function BookReviews({bookId,user,presentation='default',onSummary}:{bookId:number;user:User|null;presentation?:'default'|'detail';onSummary?:(average:number,count:number)=>void}) {
  const [page,setPage]=useState<ReviewPage|null>(null),[state,setState]=useState<ReviewState|null>(null),[editing,setEditing]=useState(false),[error,setError]=useState('');
  const [expanded,setExpanded]=useState(false),[pageNumber,setPageNumber]=useState(1);
  const generation=useRef(0);
  const publicGeneration=useRef(0);
  const detail=presentation==='detail';
  const loadPublicReviews=(number:number,scope=generation.current)=>{
    const request=++publicGeneration.current;
    const current=()=>scope===generation.current&&request===publicGeneration.current;
    void api.bookReviews(bookId,number).then(value=>{if(current())setPage(value)}).catch(reason=>{if(current())setError(reason instanceof Error?reason.message:'Không tải được đánh giá')});
  };
  useEffect(()=>{
    const request=++generation.current;
    setPage(null);setState(null);setEditing(false);setError('');setExpanded(false);setPageNumber(1);
    loadPublicReviews(1,request);
    if(user?.role==='customer')void api.reviewState(bookId).then(value=>{if(request===generation.current)setState(value)}).catch(()=>{if(request===generation.current)setState(null)});
    return()=>{generation.current++};
  },[bookId,user?.id,user?.role]);
  useEffect(()=>{if(page)onSummary?.(page.average,page.count)},[page,onSummary]);
  const currentGeneration=generation.current;
  const saved=(review:Review)=>{
    if(currentGeneration!==generation.current)return;
    setState(current=>({eligible:current?.eligible??true,review}));setEditing(false);setPageNumber(1);
    loadPublicReviews(1,currentGeneration);
  };
  const changePage=(number:number)=>{
    setPageNumber(number);setError('');
    loadPublicReviews(number);
  };
  const publicReviews=page?.items.filter(review=>review.id!==state?.review?.id)??[];
  const shownReviews=detail&&!expanded?publicReviews.slice(0,3):publicReviews;
  const reviews=<div className="review-list">{shownReviews.map(review=><article key={review.id}>{!detail&&<div className="review-avatar">{review.userName?.charAt(0).toUpperCase()}</div>}<div>{!detail&&<header><b>{review.userName}</b><span><CheckCircle2/>Đã mua hàng</span></header>}<Stars value={review.rating}/><p>{review.comment||'Đã đánh giá sản phẩm.'}</p>{detail?<b className="review-reader" title={`Đã mua hàng · ${new Date(review.createdAt).toLocaleDateString('vi-VN')}`}>{review.userName}</b>:<time>{new Date(review.createdAt).toLocaleDateString('vi-VN')}</time>}</div></article>)}</div>;
  return <section id="book-reviews" className={`book-reviews${detail?' book-reviews--detail':''}`}>
    <header>{!detail&&<span className="eyebrow">ĐÁNH GIÁ SÁCH</span>}<h2>{detail&&<MessageSquare size={17} aria-hidden="true"/>}{detail?'Sau trang sách cuối cùng.':'Nhận xét từ độc giả'}</h2>{detail?<p>Chỉ hiển thị đánh giá từ sản phẩm thuộc đơn đã hoàn tất.</p>:page&&page.count>0?<div className="review-summary"><Stars value={page.average}/><strong>{page.average.toFixed(1)}</strong><span>{page.count} đánh giá</span></div>:<p>{page?'Chưa có đánh giá nào.':'Đang tải đánh giá…'}</p>}</header>
    {detail?<div className={`review-overview${expanded?' is-expanded':''}`}><div className="review-summary-card"><div><strong>{page?.count?page.average.toFixed(1):'—'}</strong><span>/ 5</span></div><Stars value={page?.average??0}/><small>{page?`${page.count} đánh giá`:'Đang tải…'}</small></div>{reviews}{page&&!page.count&&<p className="review-empty">Chưa có đánh giá nào.</p>}</div>:reviews}
    {detail&&publicReviews.length>3&&<button className="review-expand" onClick={()=>setExpanded(current=>!current)} aria-expanded={expanded}>{expanded?'Thu gọn':'Xem thêm đánh giá'}</button>}
    {detail&&expanded&&page&&page.count>page.limit&&<nav className="review-pagination" aria-label="Trang đánh giá"><button disabled={pageNumber<=1} onClick={()=>changePage(pageNumber-1)}>Trang trước</button><span>Trang {page.page} / {Math.ceil(page.count/page.limit)}</span><button disabled={pageNumber*page.limit>=page.count} onClick={()=>changePage(pageNumber+1)}>Trang sau</button></nav>}
    {state?.review?<div className="own-review"><b>Đánh giá của bạn</b><Stars value={state.review.rating}/>{state.review.comment&&<p>{state.review.comment}</p>}{editing?<Editor bookId={bookId} initial={state.review} onSaved={saved} onCancel={()=>setEditing(false)}/>:<div>{state.review.canEdit?<button onClick={()=>setEditing(true)}><Pencil/>Sửa đánh giá</button>:<p className="review-readonly-note">Đã đánh giá · Bạn đã dùng hết lượt chỉnh sửa đánh giá này.</p>}</div>}</div>:state?.eligible?(editing?<Editor bookId={bookId} onSaved={saved} onCancel={()=>setEditing(false)}/>:<button className="primary-button review-write" onClick={()=>setEditing(true)}>Viết đánh giá</button>):user?.role==='customer'?<p className="review-eligibility">Chỉ khách hàng đã mua và hoàn thành đơn hàng mới có thể đánh giá.</p>:null}
    {error&&<div className="notice error">{error}</div>}
  </section>;
}

export function OrderReviewModal({order,onClose,onChanged}:{order:Order;onClose:()=>void;onChanged:()=>void}) {
  const books=useMemo(()=>Array.from(new Map(order.items.filter(item=>item.bookId!==null).map(item=>[item.bookId,item])).values()),[order.items]);
  const [active,setActive]=useState<number|null>(null),[reviews,setReviews]=useState(()=>new Map(books.filter(item=>item.review).map(item=>[item.bookId!,item.review!])));
  return <div className="modal-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)onClose()}}><section className="order-review-modal" role="dialog" aria-modal="true" aria-label="Đánh giá sách trong đơn hàng"><button className="close-button" onClick={onClose}><X/></button><h2>Đánh giá sách</h2><p>Mỗi đầu sách có một đánh giá riêng.</p><div>{books.map(item=>{const review=reviews.get(item.bookId!);return <article key={item.bookId}><span><b>{item.title}</b>{review&&<small><CheckCircle2/>Đã đánh giá</small>}</span>{active===item.bookId?(review&&!review.canEdit?<div className="review-readonly"><Stars value={review.rating}/>{review.comment&&<p>{review.comment}</p>}<p className="review-readonly-note">Bạn đã dùng hết lượt chỉnh sửa đánh giá này.</p><button onClick={()=>setActive(null)}>Thu gọn</button></div>:<Editor bookId={item.bookId!} initial={review} onSaved={next=>{setReviews(current=>new Map(current).set(item.bookId!,next));setActive(null);onChanged()}} onCancel={()=>setActive(null)}/>):<button className="secondary-button" onClick={()=>setActive(item.bookId!)}>{review?(review.canEdit?'Sửa đánh giá':'Xem đánh giá'):'Đánh giá'}</button>}</article>})}</div></section></div>;
}
