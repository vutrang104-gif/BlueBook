import { ArrowRight, BookOpen, Check, Clock3, LockKeyhole, Sparkles, TicketPercent, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookCard } from '../components/books/BookCard';
import { CinematicHome } from '../components/home/CinematicHome';
import { VoucherCard } from '../components/VoucherCard';
import { useStore } from '../features/store/StoreContext';
import { api } from '../services/api';
import { fetchBooks } from '../services/books';
import type { Book, RecommendationResult } from '../types/book';
import type { PromotionDiscovery, SavedVoucher, VipMembership } from '../types/app';

const colors = ['#dfd4c8', '#d4dfd3', '#f1dfc9', '#d5d8e4', '#e6d6d8', '#d7e2dc'];
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export function HomePage() {
  const navigate = useNavigate();
  const { user, setLoginOpen } = useStore();
  const [books, setBooks] = useState<Book[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationResult | null>(null);
  const [promotions,setPromotions]=useState<PromotionDiscovery[]>([]);
  const [savedVouchers,setSavedVouchers]=useState<SavedVoucher[]>([]);
  const [membership,setMembership]=useState<VipMembership|null>(null);
  const [promotionError,setPromotionError]=useState('');
  const [savingId,setSavingId]=useState<number|null>(null);
  useEffect(() => { fetchBooks('', '', 8, 1).then(data => setBooks(data.items)).catch(() => setBooks([])); }, []);
  useEffect(() => {
    if (user?.role !== 'customer') { setRecommendations(null); return; }
    api.recommendations().then(setRecommendations).catch(() => setRecommendations(null));
  }, [user]);
  useEffect(()=>{api.discoverPromotions().then(setPromotions).catch(()=>setPromotions([]))},[]);
  useEffect(()=>{if(user?.role==='customer'){api.savedVouchers().then(setSavedVouchers).catch(()=>setSavedVouchers([]));api.vipMembership().then(setMembership).catch(()=>setMembership(null))}else{setSavedVouchers([]);setMembership(null)}},[user]);
  useEffect(() => {
    const promotion = document.querySelector('.promotion-discovery');
    const header = document.querySelector('.store-header');
    if (!promotion || !header) return;
    const observer = new IntersectionObserver(([entry]) => {
      header.classList.toggle('header-on-promotion', entry.isIntersecting);
    }, { rootMargin: '-35% 0px -35% 0px', threshold: 0 });
    observer.observe(promotion);
    return () => {
      observer.disconnect();
      header.classList.remove('header-on-promotion');
    };
  }, [promotions.length]);
  useEffect(() => {
    const catalog = document.querySelector('.home-catalog-preview');
    const header = document.querySelector('.store-header');
    if (!catalog || !header) return;
    const observer = new IntersectionObserver(([entry]) => {
      header.classList.toggle('header-on-catalog', entry.isIntersecting);
    }, { rootMargin: '-35% 0px -35% 0px', threshold: 0 });
    observer.observe(catalog);
    return () => {
      observer.disconnect();
      header.classList.remove('header-on-catalog');
    };
  }, []);
  useEffect(() => {
    const header = document.querySelector('.store-header');
    const scenes = [...document.querySelectorAll<HTMLElement>('.store-main > .cinematic-home, .store-main > section')];
    if (!header || !scenes.length) return;
    let frame = 0;
    const updateHeaderVisibility = () => {
      frame = 0;
      const atSceneStart = scenes.some(scene => {
        const top = scene.getBoundingClientRect().top;
        return top >= -48 && top <= 120;
      });
      header.classList.toggle('header-away-from-section-start', !atSceneStart);
    };
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateHeaderVisibility);
    };
    updateHeaderVisibility();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (frame) window.cancelAnimationFrame(frame);
      header.classList.remove('header-away-from-section-start');
    };
  }, [promotions.length, recommendations?.items.length]);
  const savePromotion=async(promotion:PromotionDiscovery)=>{if(!user){setLoginOpen(true);return}if(user.role!=='customer')return;setSavingId(promotion.id);setPromotionError('');try{await api.saveVoucher(promotion.code);setSavedVouchers(current=>current.some(item=>item.id===promotion.id)?current:[...current,{...promotion,isActive:true,savedAt:new Date().toISOString()}])}catch(cause){setPromotionError((cause as Error).message)}finally{setSavingId(null)}};
  const discountLabel=(promotion:PromotionDiscovery)=>promotion.discountType==='percentage'?`${promotion.discountValue}%`:promotion.discountValue%1000===0?`${promotion.discountValue/1000}K`:money.format(promotion.discountValue);
  const scopeLabel={order:'Áp dụng cho toàn đơn hàng',book:'Áp dụng cho một số sách',category:'Áp dụng cho một số thể loại'} as const;
  const scopeBadge={order:'TOÀN ĐƠN',book:'SÁCH',category:'THỂ LOẠI'} as const;
  const shortDate=(value:string)=>new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit'}).format(new Date(value));
  return <main className="store-main"><CinematicHome/>
    {user?.role === 'customer' && recommendations?.items.length ? <section className="recommendations"><div className="wrap"><div className="recommendation-heading"><div><span className="eyebrow"><Sparkles size={14}/> GỢI Ý RIÊNG CHO BẠN</span><h2>{recommendations.personalized ? 'Có thể bạn sẽ thích' : 'Bắt đầu hành trình đọc'}</h2><p>{recommendations.personalized ? 'Dựa trên những cuốn sách bạn đã xem, thêm vào giỏ và đặt mua.' : 'Một vài lựa chọn đang được độc giả BlueBook quan tâm.'}</p></div><span className="recommendation-badge">Cập nhật theo sở thích</span></div><div className="recommendation-row">{recommendations.items.map(book => <article key={book.id} className="recommendation-card" role="link" tabIndex={0} onClick={() => navigate(`/books/${book.id}`)} onKeyDown={event => { if (event.key === 'Enter') navigate(`/books/${book.id}`); }}><div className="recommendation-cover" style={{ backgroundColor: colors[book.id % colors.length], backgroundImage: book.image_url ? `url(${book.image_url})` : undefined }}>{!book.image_url && <BookOpen/>}</div><div><span>{book.category}</span><h3>{book.title}</h3><p>{book.recommendation_reason}</p><strong>{money.format(book.price)}</strong></div><ArrowRight className="recommendation-arrow"/></article>)}</div></div></section> : null}
    {promotions.length>0&&<section className="promotion-discovery"><span className="promotion-snap-anchor" aria-hidden="true"/><div className="promotion-discovery-inner wrap"><div className="promotion-discovery-heading"><div className="promotion-discovery-copy"><span className="eyebrow"><TicketPercent size={15}/> ƯU ĐÃI DÀNH CHO BẠN</span><h2><span>Bùng nổ ưu đãi</span><span>Lấy mã — giảm ngay</span></h2><p>Lưu ưu đãi dành cho bạn và sử dụng khi thanh toán.</p>{promotionError&&<p className="promotion-inline-error" role="alert">{promotionError}</p>}</div><div className="promotion-discovery-art" aria-hidden="true"><span className="promo-burst"><Zap/></span><span className="promo-ticket"><TicketPercent/></span><i/><i/><i/><i/><i/></div></div><div className="promotion-discovery-grid">{promotions.slice(0,6).map(promotion=>{const saved=savedVouchers.some(item=>item.id===promotion.id),locked=Boolean(promotion.minimumVipTier&&(!membership||membership.currentTier.level<promotion.minimumVipTier.level)),requirement=promotion.minimumVipTier?`${promotion.minimumVipTier.name} trở lên`:'';return <VoucherCard key={promotion.id} variant="discovery" benefit={discountLabel(promotion)} scopeLabel={scopeBadge[promotion.scope]} code={promotion.code} name={promotion.name} status={locked?`Dành cho ${requirement}`:promotion.status==='scheduled'?'Sắp diễn ra':''} tone={promotion.status} unavailable={locked} details={<>{promotion.description&&<span className="voucher-ticket-description">{promotion.description}</span>}<span>{locked&&<><LockKeyhole size={14}/> {requirement} · </>}{scopeLabel[promotion.scope]}{promotion.minimumOrderAmount>0&&` · Đơn từ ${money.format(promotion.minimumOrderAmount)}`}{promotion.maximumDiscount&&` · Tối đa ${money.format(promotion.maximumDiscount)}`}</span></>} footer={<><Clock3/>{promotion.status==='scheduled'?`Bắt đầu ${shortDate(promotion.startAt)}`:`Hết hạn ${shortDate(promotion.endAt)}`}</>} action={locked&&user?<button onClick={()=>navigate('/account/membership')}>Xem hạng<ArrowRight/></button>:<button className={saved?'saved':''} disabled={saved||savingId===promotion.id} onClick={()=>void savePromotion(promotion)}>{saved?<><Check/>Đã lưu</>:<>{savingId===promotion.id?'Đang lưu...':!user&&promotion.minimumVipTier?'Đăng nhập':'Nhận mã'}<ArrowRight/></>}</button>}/>})}</div></div></section>}
    <section className="catalog home-catalog-preview wrap" id="books"><div className="section-heading"><div><span className="eyebrow">TUYỂN CHỌN DÀNH CHO BẠN</span><h2>Khám phá tủ sách <span>BlueBook</span></h2><p>Một vài đầu sách từ bộ sưu tập hiện tại của BlueBook.</p></div><Link className="catalog-view-all" to="/books">Xem toàn bộ tủ sách <ArrowRight/></Link></div>
      {books.length ? <div className="book-grid">{books.map(book => <BookCard key={book.id} book={book}/>)}</div> : <div className="notice">Đang cập nhật tủ sách…</div>}
    </section>
    <section className="newsletter" id="about"><div className="wrap newsletter-inner"><div><span className="eyebrow">MỘT CHÚT CẢM HỨNG MỖI NGÀY</span><h2>Chuyện hay bắt đầu<br/>từ một trang sách.</h2></div><div className="newsletter-right"><p>Khách có thể tự do khám phá tủ sách. Hãy đăng ký tài khoản để có giỏ hàng, đặt mua và theo dõi trạng thái xét duyệt.</p>{!user && <button className="link-button" onClick={() => setLoginOpen(true)}>Đăng ký để mua sách <ArrowRight size={17}/></button>}</div></div></section>
  </main>;
}
