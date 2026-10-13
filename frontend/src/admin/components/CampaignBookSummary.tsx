import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import type { CampaignBook } from '../types';
import { bookReleaseLabel, campaignDate } from '../campaignPresentation';

export function CampaignBookSummary({book}:{book:CampaignBook}) {
  return <div className="bo-campaign-book">
    <div className="bo-campaign-cover">{book.image_url?<img src={book.image_url} alt=""/>:<BookOpen/>}</div>
    <div><b>{book.title}</b><p>{bookReleaseLabel(book)}</p>
      <small>Ngày mở bán của sách: {campaignDate(book.release_at)}</small>
      <small>{book.is_active===false?'Sách đã ngừng bán':book.category_is_active===false?'Thể loại đã tắt':book.stock>0?`Còn ${book.stock} cuốn`:'Tạm hết hàng'}</small>
      <Link to="/admin/books">Quản lý sách / chỉnh lịch mở bán</Link>
    </div>
  </div>;
}
