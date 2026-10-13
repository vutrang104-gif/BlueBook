import { useToast } from '../../components/Toast';
import { Eye, EyeOff, Search, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { adminApi } from '../api';
import { BookFilter } from '../components/BookFilter';
import { Empty, ErrorState, Loading, Modal, PageHeader, Pagination, StatusBadge } from '../components/Common';
import type { AdminReview, Page } from '../types';

export function ReviewsPage(){
  const toast=useToast();
  const [page,setPage]=useState(1),[data,setData]=useState<Page<AdminReview>|null>(null),[error,setError]=useState('');
  const [search,setSearch]=useState(''),[q,setQ]=useState(''),[book,setBook]=useState<{id:number;title:string}|null>(null),[rating,setRating]=useState(''),[visibility,setVisibility]=useState('all'),[refresh,setRefresh]=useState(0);
  const [moderating,setModerating]=useState<AdminReview|null>(null),[busy,setBusy]=useState(false),[actionError,setActionError]=useState('');
  useEffect(()=>{const timer=window.setTimeout(()=>{setQ(search.trim());setPage(1)},250);return()=>window.clearTimeout(timer)},[search]);
  useEffect(()=>{
    let current=true;setError('');setData(null);
    adminApi.reviews({page,limit:20,q,bookId:book?.id,rating,visibility}).then(result=>{if(current){const lastPage=Math.max(1,Math.ceil(result.total/result.limit));if(page>lastPage)setPage(lastPage);else setData(result)}}).catch(cause=>{if(current)setError(cause.message)});
    return()=>{current=false};
  },[page,q,book?.id,rating,visibility,refresh]);
  const moderate=async()=>{
    if(!moderating||busy)return;setBusy(true);setActionError('');
    try{await adminApi.setReviewVisibility(moderating.id,!moderating.isHidden);toast.success(moderating.isHidden?'Đã khôi phục đánh giá.':'Đã ẩn đánh giá.');setModerating(null);setRefresh(value=>value+1)}
    catch(cause){setActionError((cause as Error).message)}finally{setBusy(false)}
  };
  return <><PageHeader eyebrow="NỘI DUNG KHÁCH HÀNG" title="Đánh giá" description="Tìm kiếm, ẩn và khôi phục đánh giá của khách hàng."/>
    <div className="bo-moderation-toolbar">
      <label className="bo-search"><Search/><input aria-label="Tìm đánh giá" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Tìm khách hàng / nhận xét / sách..."/></label>
      <BookFilter value={book} onChange={value=>{setBook(value);setPage(1)}}/>
      <select aria-label="Lọc số sao" value={rating} onChange={event=>{setRating(event.target.value);setPage(1)}}><option value="">Tất cả số sao</option>{[1,2,3,4,5].map(star=><option key={star} value={star}>{star} sao</option>)}</select>
      <select aria-label="Lọc trạng thái hiển thị" value={visibility} onChange={event=>{setVisibility(event.target.value);setPage(1)}}><option value="all">Tất cả trạng thái</option><option value="visible">Đang hiển thị</option><option value="hidden">Đã ẩn</option></select>
    </div>
    {error?<ErrorState message={error}/>:!data?<Loading/>:<>
      {data.items.length===0?<Empty>Không có đánh giá phù hợp với bộ lọc.</Empty>:<div className="bo-table-wrap"><table className="bo-table"><thead><tr><th>Sách</th><th>Khách hàng</th><th>Số sao</th><th>Nhận xét</th><th>Ngày đánh giá</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{data.items.map(review=><tr key={review.id}><td><b>{review.bookTitle}</b></td><td><b>{review.userName}</b><small>{review.userEmail}</small></td><td><span className="bo-review-rating"><Star/>{review.rating}</span></td><td className="bo-review-comment">{review.comment||<small>Không có nhận xét</small>}</td><td>{new Date(review.createdAt).toLocaleDateString('vi-VN')}</td><td><StatusBadge status={review.isHidden?'rejected':'completed'}>{review.isHidden?'Đã ẩn':'Đang hiển thị'}</StatusBadge></td><td><button className="bo-icon-button" aria-label={review.isHidden?'Khôi phục đánh giá':'Ẩn đánh giá'} title={review.isHidden?'Khôi phục đánh giá':'Ẩn đánh giá'} onClick={()=>{setModerating(review);setActionError('')}}>{review.isHidden?<Eye/>:<EyeOff/>}</button></td></tr>)}</tbody></table></div>}
      <Pagination page={data.page} total={data.total} limit={data.limit} onChange={setPage}/>
    </>}
    {moderating&&<Modal title={moderating.isHidden?'Khôi phục đánh giá này?':'Ẩn đánh giá này?'} busy={busy} onClose={()=>{if(!busy)setModerating(null)}}>
      <p className="bo-copy">{moderating.isHidden?'Đánh giá sẽ hiển thị trở lại và được tính vào điểm đánh giá của sản phẩm.':'Đánh giá sẽ không còn hiển thị cho khách hàng và không được tính vào điểm đánh giá của sản phẩm. Dữ liệu đánh giá vẫn được lưu lại.'}</p>
      {actionError&&<p className="bo-form-error" role="alert">{actionError}</p>}
      <div className="bo-modal-actions"><button className="bo-secondary" disabled={busy} onClick={()=>setModerating(null)}>Hủy</button><button className="bo-primary" disabled={busy} onClick={()=>void moderate()}>{busy?'Đang lưu…':moderating.isHidden?'Khôi phục':'Ẩn đánh giá'}</button></div>
    </Modal>}
  </>;
}
