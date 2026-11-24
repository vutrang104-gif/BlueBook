import { ArrowLeft, ArrowRight, BookOpen, Heart, Truck } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { BookCard, bookPresentationAt } from '../books/BookCard';
import { ProductLaunchActions } from './ProductLaunchActions';
import type { PublicCampaign } from '../../types/campaign';
import type { Book, Category } from '../../types/book';

export const homeCategories = [
  { name: 'Văn học', description: 'Những câu chuyện chạm đến trái tim', shape: '275-4653-CategoryVanHcOrganicVector.svg', image: '275-4655-IllustrationCatLiterature.png' },
  { name: 'Phát triển bản thân', description: 'Sống tốt hơn mỗi ngày', shape: '275-4662-CategoryPhatTrinBnThanOrganicVector.svg', image: '275-4664-IllustrationCatGrowth.png' },
  { name: 'Kinh doanh', description: 'Tư duy lớn hơn mỗi ngày', shape: '275-4671-CategoryKinhDoanhOrganicVector.svg', image: '275-4673-IllustrationCatBusiness.png' },
  { name: 'Khoa học & Khám phá', description: 'Hiểu thế giới rộng lớn hơn', shape: '275-4680-CategoryKhoaHcKhamPhaOrganicVector.svg', image: '275-4682-IllustrationCatScience.png' },
  { name: 'Nghệ thuật & Sáng tạo', description: 'Nuôi dưỡng trí tưởng tượng', shape: '275-4689-CategoryNghThutSangToOrganicVector.svg', image: '275-4691-IllustrationCatArt.png' },
  { name: 'Thiếu nhi', description: 'Câu chuyện nhỏ, ước mơ lớn.', shape: '275-4698-CategoryThiuNhiOrganicVector.svg', image: '275-4700-IllustrationCatKids.png' },
];
export const art = (name: string) => `/figma-assets/${name}`;

export function ApprovedHomeHero({ campaign }: { campaign: PublicCampaign | null }) {
  return <section className="approved-hero" aria-labelledby="home-title">
    <div className="approved-hero-copy"><span className="bb-eyebrow">GOOD BOOKS BRIGHTER DAYS</span><h1 id="home-title">Mở sách.<br/>Mở thế giới.</h1><p>Những cuốn sách hay luôn mở ra<br/>những chân trời mới.</p><Link className="bb-pill" to="/books">Khám phá ngay <ArrowRight size={16}/></Link></div>
    <img className="approved-hero-art" src={art('275-4606-IllustrationHero.png')} alt="Sách mở ra những chân trời mới" width="429" height="446" fetchPriority="high"/>
    <div className="approved-trust"><span><BookOpen/><small>Sách chính hãng<br/>100%</small></span><span><Truck/><small>Giao hàng<br/>nhanh chóng</small></span><span><Heart/><small>Đồng hành<br/>cùng bạn mỗi ngày</small></span></div>
    <div className="approved-hero-asides"><article className={`home-upcoming${campaign && campaign.book.title.length > 64 ? ' home-upcoming--long' : ''}`}><div><span>Sắp ra mắt</span><h2>{campaign ? campaign.book.title : 'Những cuốn sách đáng mong đợi'}</h2>{campaign ? <ProductLaunchActions campaign={campaign}/> : <Link to="/books">Khám phá ngay <ArrowRight size={16}/></Link>}</div><img src={art('275-4630-IllustrationUpcoming.png')} alt="" width="192" height="171"/></article><article className="home-rewards"><h2>BlueBook Rewards</h2><p>Đọc nhiều hơn<br/>Nhận nhiều hơn</p><Link className="bb-pill light" to="/rewards">Tìm hiểu thêm <ArrowRight size={16}/></Link><img src={art('275-4641-IllustrationRewards.png')} alt="" width="150" height="160"/></article></div>
  </section>;
}

export function ApprovedCategories({ categories }: { categories: Category[] }) {
  return <section className="approved-categories" id="categories"><div className="bb-section-heading"><div><span className="bb-eyebrow">KHÁM PHÁ THẾ GIỚI SÁCH</span><h2>Danh mục nổi bật</h2></div><Link to="/books">Xem tất cả danh mục <ArrowRight size={16}/></Link></div><div className="home-category-grid">{homeCategories.map(item => {
    const category = categories.find(category => category.name.toLocaleLowerCase('vi') === item.name.toLocaleLowerCase('vi'));
    return <Link className="home-category" key={item.name} to={`/books?${category ? `category=${encodeURIComponent(category.slug)}` : `q=${encodeURIComponent(item.name)}`}`} style={{backgroundImage:`url(${art(item.shape)})`}}><img src={art(item.image)} alt="" loading="lazy"/><h3>{item.name}</h3><p>{item.description}</p><span className="bb-round"><ArrowRight size={16}/></span></Link>;
  })}</div></section>;
}

export function ApprovedFeatured({ books, loading, error, retry }: { books: Book[]; loading: boolean; error: string; retry: () => void }) {
  const row = useRef<HTMLDivElement>(null);
  return <section className="approved-featured" id="featured-stage"><div className="bb-section-heading"><div><span className="bb-eyebrow">NHỮNG CUỐN SÁCH NỔI BẬT</span><h2>Tuyển chọn cho bạn</h2></div><div className="featured-arrows"><button className="bb-round" aria-label="Sách trước" onClick={() => row.current?.scrollBy({left:-280,behavior:'smooth'})}><ArrowLeft size={16}/></button><button className="bb-round" aria-label="Sách tiếp theo" onClick={() => row.current?.scrollBy({left:280,behavior:'smooth'})}><ArrowRight size={16}/></button></div></div>{error ? <div className="notice" role="alert">Tủ sách đang gián đoạn một chút. <button onClick={retry}>Thử tải lại</button></div> : loading ? <div className="notice" role="status">Đang mở tủ sách…</div> : books.length ? <div className="home-featured-row" ref={row}>{books.map((book,index)=><BookCard key={book.id} book={book} variant="horizontal" presentation={bookPresentationAt(index)}/>)}</div> : <div className="notice">Tủ sách đang được cập nhật. <Link to="/books">Khám phá tủ sách</Link></div>}</section>;
}

export function ApprovedEditorial() {
  return <><section className="approved-offers" aria-label="Khám phá BlueBook"><article className="home-shipping"><span className="bb-eyebrow">ƯU ĐÃI ĐẶC BIỆT</span><h2>Freeship<br/>toàn quốc</h2><p>Cho đơn từ 300.000đ</p><img src={art('275-4773-IllustrationShipping.png')} alt="" loading="lazy"/></article><article className="home-gifting"><span className="bb-eyebrow">SÁCH LÀ MÓN QUÀ TUYỆT VỜI</span><h2>Tặng sách,<br/>trao yêu thương</h2><Link className="bb-pill light" to="/books">Chọn quà ngay <ArrowRight size={16}/></Link><img src={art('275-4779-IllustrationGifting.png')} alt="" loading="lazy"/></article><article className="home-discount"><span className="bb-eyebrow">ƯU ĐÃI HỘI VIÊN</span><h2>Giảm đến<br/>30%</h2><p>Cho hàng ngàn tựa sách</p><img src={art('275-4788-IllustrationDiscount.png')} alt="" loading="lazy"/><Link className="bb-round" to="/account/membership" aria-label="Khám phá ưu đãi hội viên"><ArrowRight size={16}/></Link></article></section>
  <section className="approved-author" id="about"><div className="author-copy"><span className="bb-eyebrow">TÁC GIẢ CỦA THÁNG</span><h2>Nguyễn Nhật Ánh</h2><p>“Những câu chuyện bình dị<br/>dành cho những tâm hồn đẹp.”</p><Link className="bb-pill" to="/books?q=Nguy%E1%BB%85n%20Nh%E1%BA%ADt%20%C3%81nh">Khám phá các sách <ArrowRight size={16}/></Link></div><div className="author-portrait"><img src={art('275-4801-IllustrationAuthor.png')} alt="Nhà văn Nguyễn Nhật Ánh" loading="lazy"/></div><blockquote>“Vì mỗi đứa trẻ<br/>đều xứng đáng có<br/>một tuổi thơ thật đẹp.”<cite>— NGUYỄN NHẬT ÁNH</cite></blockquote><Link className="author-books" to="/books?q=Nguy%E1%BB%85n%20Nh%E1%BA%ADt%20%C3%81nh" aria-label="Sách của Nguyễn Nhật Ánh"><img src={art('275-4811-IllustrationAuthorBooks.png')} alt="Những cuốn sách của Nguyễn Nhật Ánh" loading="lazy"/><ArrowRight size={16}/></Link></section></>;
}
