import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RewardsCountdown } from '../features/rewards/RewardsCountdown';
import { useRewards } from '../features/rewards/useRewards';
import '../rewards.css';

const gifts = ['Rừng xanh', 'Mận chín', 'Bạc hà', 'Mật ong', 'Hoa đào', 'Lá biếc'];
const number = (amount: number) => amount.toLocaleString('vi-VN');
const dateLabel = (value: string) => value.split('-').reverse().join('/');
const time = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' });
const eventStatus = { active: '', upcoming: 'Sự kiện chưa bắt đầu', ended: 'Sự kiện đã kết thúc', inactive: 'Sự kiện đang tạm dừng' };
const luckyBox = 'LUCKY_BOX_2026';

function GiftArtwork({ box }: { box: number }) {
  return <span className="rewards-gift-art" data-box={box} aria-hidden="true">
    <span className="rewards-gift-part rewards-gift-base"/>
    <span className="rewards-gift-part rewards-gift-lid"/>
  </span>;
}

export function RewardsPage() {
  const { state, refreshing, pending, error, historyError, historyBusy, feedback, refresh, claim, loadMore } = useRewards();
  const [params] = useSearchParams();
  const [dismissedReceipt, setDismissedReceipt] = useState<number | null>(null);
  const view = params.get('view');
  const event = state?.campaign;
  const daily = state?.daily;
  const today = daily?.rewards.find(day => day.day === daily.rewardCycleDay);
  const blocked = refreshing || pending !== null || Boolean(error);
  const receipt = !view && feedback?.kind === 'box' && feedback.key !== dismissedReceipt && event?.selectedBox && event.todayClaimed
    ? { box: event.selectedBox, amount: feedback.amount, key: feedback.key }
    : null;
  const receiptKey = receipt?.key;
  const openingBox = !view && typeof pending === 'number' ? pending : null;

  useEffect(() => { window.scrollTo({ top: 0, left: 0 }); }, [view, receiptKey, openingBox]);

  return <main className="rewards-page" aria-label="Bluk Rewards">
    <div className="rewards-wrap">
      {error && <div className="rewards-error" role="alert">
        <span>{error}</span><button onClick={() => void refresh()} disabled={blocked && (refreshing || pending !== null)}>Tải lại trạng thái</button>
      </div>}
      {historyError && <p className="rewards-error" role="alert">{historyError}</p>}
      {!state || !daily ? (!error && <p role="status">Đang tải Bluk…</p>) : view === 'history' ? (
        <section className="rewards-subpage rewards-history-page" aria-labelledby="rewards-history-title">
          <header className="rewards-history-heading">
            <h1 id="rewards-history-title">Lịch sử Bluk</h1>
            <Link className="rewards-primary" to="/rewards">Về Bluk</Link>
          </header>
          {state.history.items.length ? <ul className="rewards-history-list">
            {state.history.items.map(item => <li key={item.id}>
              <span className="bluk-coin-art" aria-hidden="true"/>
              <b>{item.reason}</b>
              <time dateTime={item.createdAt} title={time.format(new Date(item.createdAt))}>{dateLabel(item.date)}</time>
              <strong data-negative={item.amount < 0}>{item.amount > 0 ? '+' : ''}{number(item.amount)} Bluk</strong>
            </li>)}
          </ul> : <div className="rewards-history-empty"><span className="bluk-coin-art" aria-hidden="true"/><p>Chưa có giao dịch Bluk</p></div>}
          {state.history.nextCursor && <button className="rewards-secondary" onClick={() => void loadMore()} disabled={historyBusy || blocked}>{historyBusy ? 'Đang tải…' : 'Xem thêm'}</button>}
        </section>
      ) : view === 'rules' ? (
        <section className="rewards-subpage" aria-labelledby="rewards-rules-title">
          <h1 id="rewards-rules-title">Cách nhận Bluk</h1>
          <ul className="rewards-rules">
            <li>Điểm danh mỗi ngày để nhận Bluk theo mốc trên lịch.</li>
            {event && <li>Mỗi ngày bạn được chọn một trong {event.boxCount} hộp quà.</li>}
            {!!event?.maxRewardAmount && <li>Quà có giá trị tới {number(event.maxRewardAmount)} Bluk và được cộng vào số dư.</li>}
          </ul>
          <Link className="rewards-primary" to="/rewards">Quay lại bàn quà</Link>
        </section>
      ) : openingBox !== null ? (
        <section className="rewards-subpage rewards-receipt rewards-opening" aria-label="Đang mở hộp quà" aria-busy="true">
          <GiftArtwork box={openingBox}/>
          <span className="bluk-coin-art rewards-receipt-coin rewards-coin-back" aria-hidden="true"/>
          <p className="rewards-sr-only" role="status">Đang mở hộp…</p>
        </section>
      ) : receipt ? (
        <section className="rewards-subpage rewards-receipt" key={receipt.key} aria-label="Phần thưởng hộp quà">
          <GiftArtwork box={receipt.box}/>
          <span className="bluk-coin-art rewards-receipt-coin" aria-hidden="true"/>
          <p className="rewards-receipt-box">Hộp {gifts[receipt.box - 1]}</p>
          <h1 role="status">+{number(receipt.amount)} Bluk</h1>
          <p>Đã cộng vào số dư Bluk</p>
          <button className="rewards-primary" onClick={() => setDismissedReceipt(receipt.key)}>Xem số dư mới <span aria-hidden="true">→</span></button>
        </section>
      ) : <>
        <section className="rewards-daily" aria-labelledby="daily-title">
          <div className="rewards-daily-heading">
            <h1 id="daily-title">Điểm danh</h1>
            <p>{daily.streak} ngày liên tiếp</p>
            <button className="rewards-claim rewards-primary" data-claimed={daily.todayClaimed || undefined} disabled={blocked || daily.todayClaimed || !today} onClick={() => void claim('checkin')}>
              {pending === 'checkin' ? 'Đang nhận…' : daily.todayClaimed && today ? `Đã nhận ${number(today.amount)} Bluk` : today ? `Nhận ${number(today.amount)} Bluk →` : 'Điểm danh'}
            </button>
          </div>
          <ol className="rewards-days" aria-label="Chu kỳ điểm danh 7 ngày">
            {daily.rewards.map(day => {
              const current = day.day === daily.rewardCycleDay;
              return <li key={day.day} className={`rewards-day is-${day.state}`} aria-current={current ? 'step' : undefined}>
                <span>{current ? 'Hôm nay' : `Ngày ${day.day}`}</span>
                {day.state === 'received'
                  ? <span className="rewards-day-tick" aria-label="Đã nhận"><Check size={21}/></span>
                  : <span className="bluk-coin-art" aria-hidden="true"/>}
                <strong>+{number(day.amount)}</strong>
              </li>;
            })}
          </ol>
          {feedback?.kind === 'checkin' && <span className="rewards-sr-only" role="status">Đã nhận {number(feedback.amount)} Bluk.</span>}
        </section>

        {event && <section className="rewards-game" aria-labelledby="game-title">
          <div className="rewards-banner">
            <div className="rewards-banner-art">
              <img src={event.code === luckyBox && event.bannerUrl === '/rewards-assets/event-banner.png'
                ? '/bluebook/version-a/bluk/daily-banner.png' : event.bannerUrl} alt=""/>
            </div>
            <div className="rewards-banner-copy">
              <small>BLUEBOOK &nbsp; / &nbsp; {event.todayClaimed ? 'QUÀ HÔM NAY' : 'QUÀ MỖI NGÀY'}</small>
              <h2 id="game-title">{event.todayClaimed ? `+${number(event.rewardAmount ?? 0)} Bluk` : event.code === luckyBox ? <>Mở hộp <em>may mắn</em></> : event.name}</h2>
              {event.todayClaimed ? <strong>Đã cộng vào số dư của bạn</strong> : !!event.maxRewardAmount && <strong>Nhận tới {number(event.maxRewardAmount)} Bluk mỗi ngày</strong>}
              <p>{event.status !== 'active' ? eventStatus[event.status] : event.todayClaimed
                ? 'Ngày mai lại có một hộp quà mới!'
                : 'Chọn một trong sáu hộp quà. Bạn còn 1 lượt hôm nay.'}</p>
              {event.status === 'active' && event.todayClaimed && <RewardsCountdown serverTime={state.serverTime} nextRefreshAt={state.nextRefreshAt}/>}
            </div>
          </div>
          {event.todayClaimed ? <section className="rewards-inline-history" aria-label="Lịch sử Bluk">
            <h2><Link to="/rewards?view=history" aria-label="Lịch sử giao dịch">Lịch sử Bluk</Link></h2>
            <ul>{state.history.items.slice(0, 2).map(item => <li key={item.id}>
              <span className="bluk-coin-art" aria-hidden="true"/><span>{item.reason}</span><time dateTime={item.createdAt}>{item.date === state.businessDate ? 'Hôm nay' : dateLabel(item.date)}</time><strong>{item.amount > 0 ? '+' : ''}{number(item.amount)} Bluk</strong>
            </li>)}</ul>
          </section> : <div className="rewards-boxes" aria-label="Chọn hộp quà" aria-busy={typeof pending === 'number'}>
            {gifts.map((name, index) => {
              const box = index + 1;
              return <button
                key={name}
                className="rewards-box"
                disabled={blocked || event.status !== 'active' || event.todayClaimed}
                onClick={() => void claim(box)}
                aria-label={`Mở hộp quà ${box} · ${name}`}
              >
                <GiftArtwork box={box}/>
                <span>{name} →</span>
              </button>;
            })}
          </div>}
        </section>}
        {!event && <p className="rewards-empty">Chưa có sự kiện mở hộp.</p>}
        <nav className="rewards-links" aria-label="Thông tin Bluk">
          {!event?.todayClaimed && <Link to="/rewards?view=history">Lịch sử giao dịch <span aria-hidden="true">→</span></Link>}
          <Link to="/rewards?view=rules">Thể lệ nhận Bluk <span aria-hidden="true">→</span></Link>
        </nav>
      </>}
    </div>
  </main>;
}
