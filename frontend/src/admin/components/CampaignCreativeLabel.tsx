import type { Campaign } from '../types';

export function CampaignCreativeLabel({campaign}:{campaign:Campaign}) {
  if(!campaign.creativeKey) return <>—</>;
  return <>{campaign.creativeLabel??campaign.creativeKey}{!campaign.creativeLabel&&
    <small className="bo-status-badge">Creative không còn được hỗ trợ</small>}</>;
}
