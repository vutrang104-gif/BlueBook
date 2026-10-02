import { Star, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { adminApi } from '../api';
import { Empty, ErrorState, Loading, PageHeader, Pagination } from '../components/Common';
import type { AdminReview, Page } from '../types';

export function ReviewsPage(){
  const [page,setPage]=useState(1),[data,setData]=useState<Page<AdminReview>|null>(null),[error,setError]=useState('');
  const load=()=>{setError('');void adminApi.reviews(page).then(setData).catch(reason=>setError(reason instanceof Error?reason.message:'Không tải được đánh giá'))};
  useEffect(load,[page]);
  const remove=async(review:AdminReview)=>{if(!window.confirm('Bạn có chắc muốn xóa đánh giá này?'))return;try{await adminApi.deleteReview(review.id);load()}catch(reason){setError(reason instanceof Error?reason.message:'Không thể xóa đánh giá')}};
  return <><PageHeader eyebrow="NỘI DUNG KHÁCH HÀNG" title="Đánh giá" description="Theo dõi và loại bỏ đánh giá không phù hợp."/>{error?<ErrorState message={error}/>:!data?<Loading/>:data.items.length===0?<Empty>Chưa có đánh giá sách.</Empty>:<><div className="bo-table-wrap"><table className="bo-table"><thead><tr><th>Sách</th><th>Khách hàng</th><th>Số sao</th><th>Nhận xét</th><th>Ngày đánh giá</th><th>Thao tác</th></tr></thead><tbody>{data.items.map(review=><tr key={review.id}><td><b>{review.bookTitle}</b></td><td><b>{review.userName}</b><small>{review.userEmail}</small></td><td><span className="bo-review-rating"><Star/>{review.rating}</span></td><td className="bo-review-comment">{review.comment||<small>Không có nhận xét</small>}</td><td>{new Date(review.createdAt).toLocaleDateString('vi-VN')}</td><td><button className="bo-icon-danger" aria-label="Xóa đánh giá" onClick={()=>void remove(review)}><Trash2/></button></td></tr>)}</tbody></table></div><Pagination page={data.page} total={data.total} limit={data.limit} onChange={setPage}/></>}</>;
}
