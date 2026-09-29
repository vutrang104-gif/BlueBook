import type { CSSProperties } from 'react';
import type { PromoCampaign } from './campaigns';

export function AliceBook({ className = '' }: { className?: string }) {
  return <div className={`alice-book ${className}`} aria-hidden="true">
    <span className="alice-book-back"/>
    <span className="alice-book-pages"/>
    <span className="alice-book-cover">
      <span className="alice-cover-fallback"><small>BLUEBOOK PRESENTS</small><b>ALICE</b><em>Adventures in Wonderland</em></span>
      <img src="/assets/alice-cover.png" alt=""/>
    </span>
    <span className="alice-book-spine">ALICE · LEWIS CARROLL</span>
    <span className="alice-book-edge"/>
  </div>;
}

function PromoFace({ campaign, index }: { campaign: PromoCampaign; index: number }) {
  const angle = index * 90;
  return <article
    className={`promo-face promo-face-${index} promo-tone-${campaign.tone} ${index === 0 ? 'promo-face-alice' : ''}`}
    style={{ '--face-angle': `${angle}deg` } as CSSProperties}
  >
    {index === 0 ? <>
      <div className="promo-alice-type" aria-hidden="true"><b>ALICE</b><span>ADVENTURES IN WONDERLAND</span></div>
      <small className="promo-face-label">{campaign.eyebrow}</small>
      <span className="promo-keyhole" aria-hidden="true"/>
    </> : <>
      <div className={`promo-editorial-card promo-motif-${campaign.motif}`}>
        <small>{campaign.eyebrow}</small>
        <span className="promo-card-index">0{index + 1}</span>
        <strong>{campaign.title}</strong>
        <em>{campaign.subtitle}</em>
        <span className="promo-face-motif" aria-hidden="true"><i/><b>10</b><em>6</em></span>
        <p>{campaign.note}</p>
      </div>
    </>}
  </article>;
}

export function PromoRotor({ campaigns }: { campaigns: PromoCampaign[] }) {
  return <div className="promo-installation">
    <div className="promo-axis" aria-hidden="true"/>
    <div className="promo-rotor">
      {campaigns.map((campaign, index) => <PromoFace key={campaign.id} campaign={campaign} index={index}/>)}
    </div>
    <div className="promo-floor" aria-hidden="true"/>
  </div>;
}
