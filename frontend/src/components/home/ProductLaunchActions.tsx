import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ReleaseReminder } from '../../features/notifications/ReleaseReminder';
import { useStore } from '../../features/store/StoreContext';
import type { PublicCampaign } from '../../types/campaign';
import { campaignCta } from './productLaunch';

export function ProductLaunchActions({ campaign }: { campaign: PublicCampaign }) {
  const { user, setLoginOpen } = useStore();
  const mode = campaignCta(campaign), href = `/books/${campaign.book.id}`;
  return <>
    <div className="story-actions">
      {mode === 'reminder' ? <ReleaseReminder book={campaign.book} user={user} onLogin={() => setLoginOpen(true)} variant="cinematic"/> :
        <Link className="cinematic-primary" to={href}>{mode === 'purchase' ? 'Mua ngay' : 'Xem chi tiết'}<ArrowRight/></Link>}
      {mode !== 'detail' && <Link className="cinematic-text-button" to={href}>Xem chi tiết<ArrowRight/></Link>}
    </div>
    {!campaign.book.is_upcoming && campaign.book.stock === 0 && <p className="campaign-stock-note">Tạm hết hàng</p>}
  </>;
}
