import { useEffect, useState } from 'react';
import { fetchCampaignPlacement } from '../../services/campaigns';
import type { PublicCampaign } from '../../types/campaign';
import { alicePlacement } from './productLaunch';

type PlacementState = { status: 'loading' | 'active' | 'none' | 'error'; campaign: PublicCampaign | null };
export function useHomeCampaign(): PlacementState {
  const [state, setState] = useState<PlacementState>({ status: 'loading', campaign: null });
  useEffect(() => {
    let disposed = false, generation = 0;
    let controller: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = async () => {
      const current = ++generation;
      controller?.abort(); controller = new AbortController();
      clearTimeout(timer);
      try {
        const campaign = alicePlacement(await fetchCampaignPlacement('HOME_CINEMATIC', controller.signal));
        if (disposed || current !== generation) return;
        setState({ status: campaign ? 'active' : 'none', campaign });
        // Refresh at campaign end or product release; only the server decides the resulting state.
        const next = campaign && [campaign.endAt, ...(campaign.book.is_upcoming && campaign.book.release_at ? [campaign.book.release_at] : [])]
          .map(Date.parse).filter(at => at > Date.now()).sort((a, b) => a - b)[0];
        if (next) timer = setTimeout(() => void refresh(), Math.min(next - Date.now() + 150, 2147483647));
      } catch {
        if (disposed || current !== generation) return;
        setState({ status: 'error', campaign: null });
      }
    };
    const focus = () => { void refresh(); };
    void refresh(); window.addEventListener('focus', focus);
    return () => { disposed = true; generation++; controller?.abort(); clearTimeout(timer); window.removeEventListener('focus', focus); };
  }, []);
  return state;
}
