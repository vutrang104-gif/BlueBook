import { ArrowUpRight, Check, Lock, Percent, Sparkles, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useStore } from '../../features/store/StoreContext';
import { api } from '../../services/api';
import type { VipMembership } from '../../types/app';
import './account-membership-security.css';

const money = (value: number) => `${value.toLocaleString('vi-VN')}₫`;
const art = '/bluebook/version-a/account';

export function MembershipPage() {
  const { user } = useStore();
  const [membership, setMembership] = useState<VipMembership | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.vipMembership().then(value => { if (active) setMembership(value); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt, user?.id]);

  if (!membership) return <section className="version-a-membership">
    <header className="acct-page-head">
      <h2>Hạng thành viên</h2>
      <p>Theo dõi chi tiêu tích lũy và quyền lợi ưu đãi của bạn tại BlueBook.</p>
    </header>
    {failed ? <>
      <p role="alert">Không tải được hạng thành viên.</p>
      <button className="account-version-primary" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Thử lại</button>
    </> : <p role="status">Đang tải hạng thành viên…</p>}
  </section>;

  const { currentTier, nextTier, eligibleSpend, amountToNextTier, tiers } = membership;
  const tier = currentTier.code.toLowerCase();
  const currentIndex = Math.max(0, tiers.findIndex(item => item.code === currentTier.code));
  const tierBadge = `V${currentIndex}`;
  const progress = nextTier
    ? Math.max(0, Math.min(100, (eligibleSpend - currentTier.minimumSpend) / Math.max(1, nextTier.minimumSpend - currentTier.minimumSpend) * 100))
    : 100;
  const overallProgress = tiers.length > 1
    ? Math.min(100, ((currentIndex + (nextTier ? progress / 100 : 0)) / (tiers.length - 1)) * 100)
    : 100;

  return <section className="version-a-membership">
    <div className="acct-vip-banner" data-tier={tier}>
      <div className="acct-vip-banner-top">
        <span className="acct-vip-tag">Hạng hiện tại</span>
        <span className="acct-vip-since">Chi tiêu tích lũy tại BlueBook</span>
      </div>
      <div className="acct-vip-banner-body">
        <div className="acct-vip-banner-copy">
          <div className="acct-vip-rank-line">
            <strong className="acct-vip-code">{tierBadge}</strong>
            <span className="acct-vip-name">Thành viên {currentTier.name}</span>
          </div>
          <div className="acct-vip-mini-bar" aria-hidden="true">
            <span style={{ width: `${progress}%` }}/>
          </div>
          <p className="acct-vip-spend-line">
            <b>{money(eligibleSpend)}</b>
            {nextTier ? ` · còn ${money(amountToNextTier)} để lên ${nextTier.name}` : ' · Đã đạt hạng cao nhất'}
          </p>
          <small>
            {currentTier.automaticDiscountPercent > 0
              ? `Giảm tự động ${currentTier.automaticDiscountPercent}%`
              : 'Tích lũy đơn hàng hoàn tất để mở khóa ưu đãi giảm giá tự động'}
          </small>
        </div>
        <div className="acct-vip-banner-art" aria-hidden="true">
          <img src={`${art}/vip-banner-${tier}.png`} alt=""/>
        </div>
      </div>
    </div>

    <div className="acct-vip-roadmap">
      <div className="acct-vip-roadmap-meta">
        <span>{nextTier ? `${Math.round(progress)}% tới ${nextTier.name}` : '100% · Hạng cao nhất'}</span>
      </div>
      <div className="acct-vip-track" role="progressbar" aria-label={nextTier ? `Tiến độ lên ${nextTier.name}` : 'Đã đạt hạng cao nhất'}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
        <span style={{ width: `${overallProgress}%` }}/>
      </div>
      <div className="acct-vip-milestones">
        {tiers.map((item, idx) => {
          const achieved = idx <= currentIndex;
          const isCurrent = item.code === currentTier.code;
          return <div key={item.code} className="acct-vip-node" data-achieved={achieved || undefined} data-current={isCurrent || undefined}>
            <span className="acct-vip-node-icon" aria-hidden="true">
              {achieved ? <Check size={13}/> : <Lock size={12}/>}
            </span>
            <div>
              <strong>{item.name}</strong>
              <small>
                {isCurrent
                  ? `${item.automaticDiscountPercent ? `${item.automaticDiscountPercent}% · ` : ''}Hạng hiện tại`
                  : achieved
                    ? 'Đã đạt'
                    : `${item.automaticDiscountPercent}% · ${money(item.minimumSpend)}`}
              </small>
            </div>
          </div>;
        })}
      </div>
    </div>

    <section className="acct-vip-benefits">
      <header className="acct-section-head">
        <h3>Quyền lợi của {currentTier.name}</h3>
        <span className="acct-chip">Đang áp dụng</span>
      </header>
      <div className="acct-vip-benefit-grid">
        <article className="acct-card">
          <span className="acct-icon-chip" aria-hidden="true"><Percent size={15}/></span>
          <h4>{currentTier.automaticDiscountPercent > 0 ? `Giảm tự động ${currentTier.automaticDiscountPercent}%` : 'Tích lũy hạng thành viên'}</h4>
          <p>{currentTier.automaticDiscountPercent > 0
            ? `Tự động áp dụng mức giảm ${currentTier.automaticDiscountPercent}% cho đơn hàng đủ điều kiện.`
            : 'Mọi đơn hàng hoàn tất đều được cộng vào chi tiêu tích lũy lên hạng Silver.'}</p>
        </article>
        <article className="acct-card">
          <span className="acct-icon-chip" aria-hidden="true">{nextTier ? <ArrowUpRight size={15}/> : <Sparkles size={15}/>}</span>
          <h4>{nextTier ? `Tích lũy lên ${nextTier.name}` : `Ưu đãi ${currentTier.name}`}</h4>
          <p>{nextTier
            ? `Chi tiêu hợp lệ tiếp tục được cộng vào tiến độ lên hạng ${nextTier.name}.`
            : `Mở khóa các chương trình ưu đãi dành riêng cho hạng ${currentTier.name}.`}</p>
        </article>
        <article className="acct-card">
          <span className="acct-icon-chip" aria-hidden="true">{nextTier ? <Sparkles size={15}/> : <Star size={15}/>}</span>
          <h4>{nextTier ? `Ưu đãi ${currentTier.name}` : 'Hạng cao nhất'}</h4>
          <p>{nextTier
            ? `Mở khóa các chương trình ưu đãi dành riêng cho thành viên ${currentTier.name}.`
            : 'Bạn đã đạt cấp thành viên cao nhất của BlueBook.'}</p>
        </article>
      </div>
    </section>

    <section className="acct-card acct-vip-next-card">
      <div className="acct-vip-next-left">
        <span className="acct-vip-next-icon" aria-hidden="true">{nextTier ? <Lock size={16}/> : <Star size={16}/>}</span>
        <div>
          <span className="acct-kicker">{nextTier ? 'HẠNG TIẾP THEO' : 'TRẠNG THÁI HẠNG'}</span>
          <h4>{nextTier ? `Mở khóa ${nextTier.name}` : `Bạn đã đạt ${currentTier.name}`}</h4>
          <p>{nextTier ? `Đạt mốc chi tiêu ${money(nextTier.minimumSpend)}` : 'Hạng thành viên cao nhất'}</p>
        </div>
      </div>
      <div className="acct-vip-next-right">
        <span className="acct-chip">
          Giảm tự động {nextTier ? nextTier.automaticDiscountPercent : currentTier.automaticDiscountPercent}%
        </span>
        <ul>
          <li><Check size={13} aria-hidden="true"/> {nextTier ? `Ưu đãi dành riêng cho thành viên ${nextTier.name}` : `Quyền lợi ${currentTier.name} đang được áp dụng`}</li>
          <li><Check size={13} aria-hidden="true"/> {nextTier ? `Tự động nâng hạng ngay khi đạt mốc ${money(nextTier.minimumSpend)}` : 'Không còn hạng cao hơn để mở khóa'}</li>
        </ul>
      </div>
    </section>
  </section>;
}
