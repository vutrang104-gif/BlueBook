import { CinematicHome } from './CinematicHome';
import type { PublicCampaign } from '../../types/campaign';

export const HOME_CINEMATIC_RENDERERS = Object.freeze({ ALICE_CINEMATIC:CinematicHome });

export function getHomeCinematicRenderer(key:string|undefined) {
  return key && Object.hasOwn(HOME_CINEMATIC_RENDERERS,key)
    ? HOME_CINEMATIC_RENDERERS[key as keyof typeof HOME_CINEMATIC_RENDERERS] : null;
}

export function HomeCampaignRenderer({campaign,placementStatus}:{campaign:PublicCampaign|null;placementStatus:'loading'|'active'|'none'|'error'}) {
  const Renderer=getHomeCinematicRenderer(campaign?.creativeKey);
  return Renderer ? <Renderer campaign={campaign} placementStatus={placementStatus}/>
    : <CinematicHome campaign={null} placementStatus={placementStatus==='active'?'none':placementStatus}/>;
}
