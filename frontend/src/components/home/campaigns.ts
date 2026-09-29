export type PromoCampaign = {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  note: string;
  tone: 'alice' | 'crimson' | 'ink' | 'paper';
  motif: 'cover' | 'watch' | 'type' | 'ornament';
  cover?: string;
};

export const ALICE_CAMPAIGN: PromoCampaign = {
  id: 'alice-wonderland',
  eyebrow: 'BLUEBOOK PRESENTS',
  title: "Alice's Adventures",
  subtitle: 'in Wonderland',
  note: 'A curious passage into a world where logic bends and wonder begins.',
  tone: 'alice',
  motif: 'cover',
  cover: '/assets/alice-cover.png',
};

export const PROMO_CAMPAIGNS: PromoCampaign[] = [
  ALICE_CAMPAIGN,
  {
    id: 'bluebook-folio',
    eyebrow: 'CHAPTER I / DOWN',
    title: 'Down the rabbit hole',
    subtitle: 'Where curiosity begins',
    note: 'A passage into Wonderland.',
    tone: 'ink',
    motif: 'type',
  },
  {
    id: 'modern-classics',
    eyebrow: 'THE HATTER / SIX',
    title: 'No room for time',
    subtitle: 'A pocket-watch study',
    note: 'The hour refuses to move.',
    tone: 'paper',
    motif: 'watch',
  },
  {
    id: 'strange-worlds',
    eyebrow: 'WONDERLAND / 1865',
    title: 'The curious edition',
    subtitle: 'Lewis Carroll',
    note: 'Ornament, paper and impossible logic.',
    tone: 'crimson',
    motif: 'ornament',
  },
];
