import { ArrowRight, Check, Clock3, LockKeyhole, TicketPercent, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { EditorialHome } from '../components/home/EditorialHome';
import { VoucherCard } from '../components/VoucherCard';
import { useStore } from '../features/store/StoreContext';
import { api } from '../services/api';
import { fetchBooks } from '../services/books';
import type { Book, RecommendationResult } from '../types/book';
import type { PromotionDiscovery, SavedVoucher, VipMembership } from '../types/app';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export function HomePage({ vouchersOnly = false }: { vouchersOnly?: boolean }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const requestedPromotion = Number(params.get('promotion'));
  const { user, setLoginOpen } = useStore();
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookError, setBookError] = useState('');
  const [reload, setReload] = useState(0);
  const [recommendations, setRecommendations] = useState<RecommendationResult | null>(null);
  const [promotions,setPromotions]=useState<PromotionDiscovery[]>([]);
  const [savedVouchers,setSavedVouchers]=useState<Pick<SavedVoucher,'id'>[]>([]);
  const [membership,setMembership]=useState<VipMembership|null>(null);
  const [promotionError,setPromotionError]=useState('');
  const [savingId,setSavingId]=useState<number|null>(null);
  useEffect(() => { let active = true; setLoading(true); setBookError(''); fetchBooks('', '', 5, 1, { sort: 'newest' }).then(data => { if (active) setBooks(data.items); }).catch(() => { if (active) setBookError('Chưa tải được sách.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [reload]);
  useEffect(() => {
    if (user?.role !== 'customer') { setRecommendations(null); return; }
    api.recommendations().then(setRecommendations).catch(() => setRecommendations(null));
  }, [user]);
  useEffect(()=>{let active=true;api.discoverPromotions().then(items=>{if(active)setPromotions(items)}).catch(()=>{if(active)setPromotions([])});return()=>{active=false}},[requestedPromotion]);
  useEffect(()=>{let active=true;setSavedVouchers([]);setMembership(null);if(user?.role==='customer'){api.savedVouchers().then(items=>{if(active)setSavedVouchers(items)}).catch(()=>undefined);api.vipMembership().then(item=>{if(active)setMembership(item)}).catch(()=>undefined)}return()=>{active=false}},[user,requestedPromotion]);
  const savePromotion=async(promotion:PromotionDiscovery)=>{if(!user){setLoginOpen(true);return}if(user.role!=='customer')return;setSavingId(promotion.id);setPromotionError('');try{await api.saveVoucher(promotion.code);setSavedVouchers(current=>current.some(item=>item.id===promotion.id)?current:[...current,{...promotion,isActive:true,savedAt:new Date().toISOString()}])}catch(cause){setPromotionError((cause as Error).message)}finally{setSavingId(null)}};
  const discountLabel=(promotion:PromotionDiscovery)=>promotion.discountType==='percentage'?`${promotion.discountValue}%`:promotion.discountValue%1000===0?`${promotion.discountValue/1000}K`:money.format(promotion.discountValue);
  const scopeLabel={order:'Áp dụng cho toàn đơn hàng',book:'Áp dụng cho một số sách',category:'Áp dụng cho một số thể loại'} as const;
  const scopeBadge={order:'TOÀN ĐƠN',book:'SÁCH',category:'THỂ LOẠI'} as const;
  const shortDate=(value:string)=>new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit'}).format(new Date(value));
  return <main className="store-main version-a-home">
    {!vouchersOnly && <EditorialHome books={books} loading={loading} error={bookError} retry={() => setReload(value => value + 1)} recommendations={recommendations} campaign={null}/>}
    {vouchersOnly && !promotions.length && <p className="home-editorial-section">Hiện chưa có voucher để nhận.</p>}
    {vouchersOnly && promotions.length>0&&<section className="promotion-discovery"><span className="promotion-snap-anchor" aria-hidden="true"/><div className="promotion-discovery-inner wrap"><div className="promotion-discovery-heading"><div className="promotion-discovery-copy"><span className="eyebrow"><TicketPercent size={15}/> ƯU ĐÃI DÀNH CHO BẠN</span><h2><span>Bùng nổ ưu đãi</span><span>Lấy mã — giảm ngay</span></h2><p>Lưu ưu đãi dành cho bạn và sử dụng khi thanh toán.</p>{promotionError&&<p className="promotion-inline-error" role="alert">{promotionError}</p>}</div><div className="promotion-discovery-art" aria-hidden="true"><span className="promo-burst"><Zap/></span><span className="promo-ticket"><TicketPercent/></span><i/><i/><i/><i/><i/></div></div><div className="promotion-discovery-grid">{[...promotions].sort((a,b)=>Number(b.id===requestedPromotion)-Number(a.id===requestedPromotion)).map(promotion=>{const saved=savedVouchers.some(item=>item.id===promotion.id),locked=Boolean(promotion.eligibleVipTiers?.length?(!membership||!promotion.eligibleVipTiers.includes(membership.currentTier.code)):promotion.minimumVipTier&&(!membership||membership.currentTier.level<promotion.minimumVipTier.level)),requirement=promotion.eligibleVipTiers?.length?promotion.eligibleVipTiers.map(tier=>({MEMBER:'Member',SILVER:'Silver',GOLD:'Gold',PLATINUM:'Platinum'}[tier])).join(', '):promotion.minimumVipTier?`${promotion.minimumVipTier.name} trở lên`:'';return <VoucherCard key={promotion.id} variant="discovery" benefit={discountLabel(promotion)} scopeLabel={scopeBadge[promotion.scope]} code={promotion.code} name={promotion.name} status={locked?`Dành cho ${requirement}`:promotion.status==='scheduled'?'Sắp diễn ra':''} tone={promotion.status} unavailable={locked} details={<>{promotion.description&&<span className="voucher-ticket-description">{promotion.description}</span>}<span>{locked&&<><LockKeyhole size={14}/> {requirement} · </>}{scopeLabel[promotion.scope]}{promotion.minimumOrderAmount>0&&` · Đơn từ ${money.format(promotion.minimumOrderAmount)}`}{promotion.maximumDiscount&&` · Tối đa ${money.format(promotion.maximumDiscount)}`}</span></>} footer={<><Clock3/>{promotion.status==='scheduled'?`Bắt đầu ${shortDate(promotion.startAt)}`:`Hết hạn ${shortDate(promotion.endAt)}`}</>} action={locked&&user?<button onClick={()=>navigate('/account/membership')}>Xem hạng<ArrowRight/></button>:<button className={saved?'saved':''} disabled={saved||savingId===promotion.id} onClick={()=>void savePromotion(promotion)}>{saved?<><Check/>Đã lưu</>:<>{savingId===promotion.id?'Đang lưu...':!user&&requirement?'Đăng nhập':'Nhận mã'}<ArrowRight/></>}</button>}/>})}</div></div></section>}
  </main>;
}
