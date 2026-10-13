import { Check, LockKeyhole } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../../services/api";
import type { VipMembership, VipTier } from "../../types/app";

const money = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});
const benefits: Record<string, string> = {
  MEMBER: "Ưu đãi công khai",
  SILVER: "Mở khóa ưu đãi Silver",
  GOLD: "Mở khóa ưu đãi Gold",
  PLATINUM: "Mở khóa mọi ưu đãi VIP",
};
export function MembershipPage() {
  const [membership, setMembership] = useState<VipMembership | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    api
      .vipMembership()
      .then(setMembership)
      .catch((cause) => setError((cause as Error).message));
  }, []);
  if (error) return <div className="account-panel notice">{error}</div>;
  if (!membership)
    return (
      <div className="account-panel notice">Đang tải hạng thành viên…</div>
    );
  const { currentTier, nextTier, eligibleSpend, amountToNextTier, tiers } =
    membership;
  const segmentStart = currentTier.minimumSpend,
    segmentEnd =
      nextTier?.minimumSpend ??
      Math.max(eligibleSpend, currentTier.minimumSpend),
    progress = nextTier
      ? Math.min(
          100,
          Math.max(
            0,
            ((eligibleSpend - segmentStart) / (segmentEnd - segmentStart)) *
              100,
          ),
        )
      : 100;
  const artwork: Record<string, string> = {
    MEMBER: "imgBiuTngSachMTiGin3D1.png",
    SILVER: "imgSilverStar3D.png",
    GOLD: "imgGoldCrown3D.png",
    PLATINUM: "imgPlatinumCrystal3D.png",
  };
  // Equal milestone segments describe position across the complete tier ladder.
  const currentTierIndex = tiers.findIndex((tier) => tier.code === currentTier.code);
  const overallProgress = tiers.length > 1 && currentTierIndex >= 0
    ? Math.min(100, Math.max(0,
        ((currentTierIndex + (nextTier ? progress / 100 : 0)) / (tiers.length - 1)) * 100,
      ))
    : 100;
  return (
    <div className={`membership-page tier-${currentTier.code.toLowerCase()}`}>
      <section className="membership-hero">
        <div className="membership-banner-layers" aria-hidden="true">
          <img
            className="membership-banner"
            src={`/account-assets/${currentTier.code.toLowerCase()}imgRectangle2.svg`}
            alt=""
          />
          <img
            className="membership-banner-tab"
            src={`/account-assets/${currentTier.code.toLowerCase()}imgVector1.svg`}
            alt=""
          />
          <img
            className="membership-banner-edge"
            src={`/account-assets/${currentTier.code.toLowerCase()}imgVector2.svg`}
            alt=""
          />
          <img
            className="membership-banner-spark"
            src={`/account-assets/${currentTier.code.toLowerCase()}imgGroup2.svg`}
            alt=""
          />
        </div>
        <div className="membership-hero-content">
          <div className="membership-hero-labels">
            <span>Hạng hiện tại</span>
            <span>Chi tiêu từ 01/01/2026 đến nay</span>
          </div>
          <div className="membership-tier-title">
            <b className="membership-tier-number">V{currentTier.level}</b>
            <h2>Thành viên {currentTier.name}</h2>
          </div>
          <div className="membership-summary-progress">
            <div className="membership-summary-progress-labels">
              <span>{currentTier.name}</span>
              <span>
                {nextTier
                  ? `${Math.round(progress)}% tới ${nextTier.name}`
                  : "Đã đạt hạng cao nhất"}
              </span>
            </div>
            <div
              className="membership-progress-bar"
              role="progressbar"
              aria-label="Tiến độ lên hạng tiếp theo"
              aria-valuenow={Math.round(progress)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuetext={nextTier
                ? `${Math.round(progress)}% tới ${nextTier.name}, còn ${money.format(amountToNextTier)}`
                : "Đã đạt hạng cao nhất"}
            >
              <i style={{ width: `${progress}%` }} />
            </div>
          </div>
          <div className="membership-eligible">
            <strong>{money.format(eligibleSpend)}</strong>
            <span>
              {nextTier
                ? `Còn ${money.format(amountToNextTier)} để lên ${nextTier.name}`
                : "Bạn đã đạt hạng cao nhất"}
            </span>
          </div>
          <p>Giảm tự động {currentTier.automaticDiscountPercent}%</p>
        </div>
        <div className="membership-illustration">
          <img
            className="membership-podium"
            src={`/account-assets/${currentTier.code.toLowerCase()}imgGroup1.svg`}
            alt=""
          />
          <img src={`/account-assets/${artwork[currentTier.code]}`} alt="" />
        </div>
      </section>
      <section
        className="membership-progress"
        aria-label="Tiến độ hạng thành viên"
      >
        <header>
          <span>{Math.round(overallProgress)}% · {nextTier ? `Tiến tới ${nextTier.name}` : "Hạng cao nhất"}</span>
        </header>
          <div
            className="membership-progress-bar membership-overall-progress"
            role="progressbar"
            aria-label="Vị trí trên thang hạng Member, Silver, Gold, Platinum"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(overallProgress)}
            aria-valuetext={`${currentTier.name}, ${Math.round(overallProgress)}% trên toàn bộ thang hạng`}
          >
            <i style={{ width: `${overallProgress}%` }} />
          </div>
        <div className="membership-milestones">
          {tiers.map((tier) => (
            <Milestone
              key={tier.code}
              tier={tier}
              current={currentTier}
              reached={tier.level <= currentTier.level}
            />
          ))}
        </div>
      </section>
      <section className="membership-benefits">
        <header>
          <h3>Quyền lợi của {currentTier.name}</h3>
          <span>Đang áp dụng</span>
        </header>
        <div className="membership-benefit-grid">
          <article>
            <i>%</i>
            <b>
              {currentTier.code === "MEMBER"
                ? "Ưu đãi thành viên"
                : `Giảm tự động ${currentTier.automaticDiscountPercent}%`}
            </b>
            <p>
              {currentTier.code === "MEMBER"
                ? "Tham gia các chương trình ưu đãi công khai của BlueBook."
                : `Tự động áp dụng mức giảm ${currentTier.automaticDiscountPercent}% cho đơn hàng đủ điều kiện.`}
            </p>
          </article>
          <article>
            <i>{nextTier ? "↗" : "✦"}</i>
            <b>
              {nextTier ? currentTier.code === "MEMBER" ? "Tích lũy nâng hạng" : `Tích lũy lên ${nextTier.name}` : `Ưu đãi ${currentTier.name}`}
            </b>
            <p>
              {nextTier
                ? "Chi tiêu hợp lệ tiếp tục được cộng vào tiến độ xét hạng."
                : `Mở khóa các chương trình ưu đãi dành riêng cho hạng ${currentTier.name}.`}
            </p>
          </article>
          <article>
            <i>{nextTier ? "✦" : "★"}</i>
            <b>{!nextTier ? "Hạng cao nhất" : currentTier.code === "MEMBER" ? "Voucher thành viên" : `Ưu đãi ${currentTier.name}`}</b>
            <p>{!nextTier ? "Bạn đã đạt cấp thành viên cao nhất của BlueBook." : currentTier.code === "MEMBER" ? "Theo dõi và sử dụng voucher phù hợp trong ví voucher của bạn." : benefits[currentTier.code]}</p>
          </article>
        </div>
      </section>
      <section className="membership-unlock">
        {nextTier && <LockKeyhole />}
        <div>
          <span className="account-label">
            {nextTier ? "HẠNG TIẾP THEO" : "TRẠNG THÁI HẠNG"}
          </span>
          <h3>
            {nextTier ? `Mở khóa ${nextTier.name}` : `Bạn đã đạt ${currentTier.name}`}
          </h3>
          <p>
            {nextTier
              ? `Đạt mốc chi tiêu ${money.format(nextTier.minimumSpend)}`
              : "Hạng thành viên cao nhất"}
          </p>
        </div>
        <div>
          <b>
            Giảm tự động{" "}
            {nextTier?.automaticDiscountPercent ??
              currentTier.automaticDiscountPercent}
            %
          </b>
          <p>✓ {nextTier ? benefits[nextTier.code] : `Quyền lợi ${currentTier.name} đang được áp dụng`}</p>
          <p>✓ {nextTier ? "Tiếp tục tích lũy chi tiêu để nâng hạng" : "Không còn hạng cao hơn để mở khóa"}</p>
        </div>
      </section>
      <p className="membership-eligibility-note">
        Chi tiêu xét hạng được tính từ các đơn hàng đã hoàn thành.
      </p>
    </div>
  );
}
function Milestone({
  tier,
  current,
  reached,
}: {
  tier: VipTier;
  current: VipTier;
  reached: boolean;
}) {
  return (
    <div
      className={`milestone-${tier.code.toLowerCase()} ${reached ? "is-reached" : ""} ${tier.code === current.code ? "is-current" : ""}`}
    >
      <span>{reached ? <Check /> : <LockKeyhole />}</span>
      <b>{tier.name}</b>
      <small>
        {tier.code === current.code
          ? tier.code === "MEMBER"
            ? "Ưu đãi công khai · Hạng hiện tại"
            : `${tier.automaticDiscountPercent}% · Hạng hiện tại`
          : reached
            ? "Đã đạt"
            : `${tier.automaticDiscountPercent}% · ${money.format(tier.minimumSpend)}`}
      </small>
    </div>
  );
}
