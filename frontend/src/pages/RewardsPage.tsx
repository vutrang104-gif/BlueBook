import { ArrowDownLeft, ArrowRight, CalendarCheck2, Check, Flame, Gift, History, Info, LoaderCircle, RotateCcw, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { useRewards } from '../features/rewards/useRewards';
import { RewardsHelp } from '../features/rewards/RewardsHelp';
import { RewardsCountdown } from '../features/rewards/RewardsCountdown';
import type { BlukTransaction } from '../types/rewards';
import '../rewards.css';

const assets = '/rewards-assets/';
const number = (amount: number) => amount.toLocaleString('vi-VN');
const dateLabel = (value: string) => value.split('-').reverse().join('/');
const time = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' });
const transactionIcon = (type: string) => {
  if (type === 'CHECKIN_EARN') return <CalendarCheck2 size={18}/>;
  if (type === 'EVENT_EARN') return <Gift size={18}/>;
  if (type === 'BLUK_SPEND' || type === 'BLUK_RESERVE') return <ShoppingBag size={18}/>;
  if (type === 'ORDER_CANCEL_RESTORE' || type === 'BLUK_RELEASE') return <RotateCcw size={18}/>;
  return <ArrowDownLeft size={18}/>;
};

export function RewardsPage() {
  const { state, refreshing, pending, error, historyError, historyBusy, feedback, refresh, claim, loadMore } = useRewards();
  const [allHistory, setAllHistory] = useState(false);
  const blocked = refreshing || pending !== null || Boolean(error);
  const event = state?.campaign;
  const groups = new Map<string, BlukTransaction[]>();
  const history = state?.history.items || [];
  (allHistory ? history : history.slice(0, 8)).forEach(item => groups.set(item.date, [...(groups.get(item.date) || []), item]));

  return <main className="rewards-page" aria-label="Bluk Rewards">
    <div className="page-container rewards-wrap">
      {error && <div className="rewards-error" role="alert"><Info size={18}/><span>{error}</span><button onClick={() => void refresh()} disabled={refreshing || pending !== null}>{refreshing ? 'Đang tải…' : 'Tải lại trạng thái'}</button></div>}
      {historyError && <p className="rewards-error" role="alert">{historyError}</p>}
      {!state ? <div className="rewards-skeleton" aria-busy="true" role="status"><span>Đang tải Bluk Rewards…</span><div/><div/></div> : <>
        <section className="rewards-card rewards-daily" aria-labelledby="daily-title">
          <div className="rewards-card-heading">
            <div className="rewards-daily-heading">
              <div className="rewards-section-title rewards-title-row"><CalendarCheck2 size={32} aria-hidden="true"/><h1 id="daily-title">Điểm danh hằng ngày</h1><RewardsHelp label="Thông tin điểm danh">Mỗi ngày nhận Bluk một lần. Bỏ lỡ một ngày sẽ reset chuỗi. Sau ngày 7, chu kỳ quay lại ngày 1 và chuỗi điểm danh vẫn tiếp tục.</RewardsHelp></div>
              <p className="rewards-subtitle">Điểm danh mỗi ngày để nhận Bluk và duy trì chuỗi của bạn.</p>
            </div>
            <div className="rewards-streak"><Flame size={32} aria-hidden="true"/><div><strong>{state.daily.streak} ngày liên tiếp</strong><small>Duy trì mỗi ngày nhé!</small></div></div>
          </div>
          <ol className="rewards-days" aria-label="Chu kỳ điểm danh 7 ngày">
            {state.daily.rewards.map(day => <li key={day.day} className={`rewards-day is-${day.state}`} aria-current={day.day === state.daily.rewardCycleDay ? 'step' : undefined}>
              <span className="rewards-day-label">Ngày {day.day}</span>
              {day.state === 'received' && <span className="rewards-day-tick" aria-hidden="true"><Check size={14} strokeWidth={3}/></span>}
              <span className="rewards-coin"><img src={`${assets}bluk-coin.png`} alt="Đồng Bluk" width="62" height="62"/></span>
              <strong>+{number(day.amount)} <span>Bluk</span></strong>
              {day.state === 'current' ? <button className="rewards-claim" disabled={blocked} onClick={() => void claim('checkin')}>
                {pending === 'checkin' && <LoaderCircle className="rewards-spin" size={14}/>}{pending === 'checkin' ? 'Đang nhận…' : 'Điểm danh ngay'}
              </button> : <span className="rewards-day-state" aria-label={day.day === state.daily.rewardCycleDay && state.daily.todayClaimed ? 'Đã điểm danh hôm nay' : undefined}>
                {day.state === 'received' ? 'Đã nhận' : 'Chưa nhận'}
              </span>}
            </li>)}
          </ol>
          {feedback?.kind === 'checkin' && <span className="rewards-sr-only" role="status">Đã nhận {number(feedback.amount)} Bluk.</span>}
        </section>

        <div className="rewards-columns">
          <section className="rewards-card rewards-game" aria-labelledby="game-title">
            <div className="rewards-card-heading"><div className="rewards-section-title rewards-title-row"><Gift size={27} aria-hidden="true"/><h2 id="game-title">Mini game</h2><RewardsHelp label="Thông tin mini game">Mỗi ngày có một lượt mở một trong sáu hộp. Phần thưởng được xác định khi mở hộp. Lượt chơi không cộng dồn sang ngày tiếp theo.</RewardsHelp></div>
              {event?.status === 'active' && (event.todayClaimed ? <RewardsCountdown serverTime={state.serverTime} nextRefreshAt={state.nextRefreshAt}/> : <span className="rewards-small-badge">Còn 1 lượt hôm nay</span>)}
            </div>
            {event ? <>
              <div className="rewards-banner-frame"><img className="rewards-banner" src={event.bannerUrl} alt={`${event.name} — Tới 50.000 Bluk mỗi ngày — ${dateLabel(event.startDate)} đến ${dateLabel(event.endDate)}`} width="2172" height="486"/></div>
              {event.status !== 'active' && <p className="rewards-event-status" role="status">{event.status === 'upcoming' ? 'Sự kiện chưa bắt đầu' : event.status === 'ended' ? 'Sự kiện đã kết thúc' : 'Sự kiện đang tạm dừng'}</p>}
              <div className="rewards-boxes" aria-label="Chọn một trong sáu hộp quà" aria-busy={typeof pending === 'number'}>
                {Array.from({ length: 6 }, (_, index) => index + 1).map(box => {
                  const opened = event.todayClaimed && event.selectedBox === box;
                  const opening = pending === box;
                  return <button key={box} className={`rewards-box ${opened ? 'is-opened' : ''} ${opening ? 'is-opening' : ''}`}
                    disabled={blocked || event.todayClaimed || event.status !== 'active'} onClick={() => void claim(box)}
                    aria-disabled={blocked || event.todayClaimed || event.status !== 'active'}
                    aria-label={opened ? `Hộp quà ${box} đã mở, nhận ${number(event.rewardAmount || 0)} Bluk` : `Mở hộp quà ${box}`}>
                    <img src={`${assets}${opened ? 'gift-opened' : 'gift-closed'}.png`} alt="" width="102" height="102"/>
                    {opening && <LoaderCircle className="rewards-box-loader rewards-spin" size={17} aria-label="Đang mở"/>}
                    {opened && <span className="rewards-box-reward">+{number(event.rewardAmount || 0)} Bluk</span>}
                  </button>;
                })}
              </div>
              {event.todayClaimed && <p className="rewards-used-note">Hôm nay bạn đã dùng lượt chơi — hẹn gặp lại ngày mai.</p>}
              {feedback?.kind === 'box' && <span className="rewards-sr-only" role="status">Bạn nhận được {number(feedback.amount)} Bluk từ hộp may mắn.</span>}
            </> : <div className="rewards-empty"><Gift size={30}/><p>Chưa có sự kiện</p></div>}
          </section>

          <section className="rewards-card rewards-history" aria-labelledby="history-title">
            <div className="rewards-card-heading"><div className="rewards-section-title"><History size={25}/><h2 id="history-title">Lịch sử Bluk</h2></div>
              {(history.length > 8 || state.history.nextCursor) && <button className="rewards-history-toggle" onClick={() => {
                setAllHistory(value => !value);
                const list = document.getElementById('rewards-history-list');
                if (list) list.scrollTop = 0;
              }} aria-expanded={allHistory} aria-controls="rewards-history-list">{allHistory ? 'Thu gọn' : 'Xem tất cả'}<ArrowRight size={13}/></button>}
            </div>
            <div id="rewards-history-list" className="rewards-history-list">{groups.size ? [...groups].map(([date, items]) => <div className="rewards-history-group" key={date}>
              <h3 className="rewards-sr-only">{date === state.businessDate ? 'Hôm nay' : dateLabel(date)}</h3>
              {items.map(item => <article className="rewards-transaction" key={item.id}><span className="rewards-transaction-icon" aria-hidden="true">{transactionIcon(item.type)}</span>
                <div><p>{item.reason}</p><time dateTime={item.createdAt}>{dateLabel(item.date)} {time.format(new Date(item.createdAt))}</time></div>
                <strong className={item.amount > 0 ? 'is-positive' : 'is-negative'}>{item.amount > 0 ? '+' : ''}{number(item.amount)} <span>Bluk</span></strong></article>)}
            </div>) : <div className="rewards-empty"><History size={30}/><p>Chưa có giao dịch</p></div>}
              {allHistory && state.history.nextCursor && <button className="rewards-more" onClick={() => void loadMore()} disabled={historyBusy || blocked}>{historyBusy ? 'Đang tải…' : 'Xem thêm'}<ArrowRight size={14}/></button>}
            </div>
          </section>
        </div>
      </>}
    </div>
  </main>;
}
