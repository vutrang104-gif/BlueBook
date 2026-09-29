import type { CSSProperties } from 'react';
import type { Book } from '../../types/book';

export type CoverLayout = 'serif' | 'vertical' | 'crop' | 'grid' | 'anchor';
export type CoverMotif = 'sunrise' | 'circuit' | 'portal' | 'blocks' | 'folio';

export type FeaturedTheme = {
  key: string;
  curated: boolean;
  paper: string;
  ink: string;
  accent: string;
  secondary: string;
  world: string;
  worldDeep: string;
  worldGlow: string;
  layout: CoverLayout;
  motif: CoverMotif;
  keyword: string;
};

const normalize = (value = '') => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/đ/g, 'd')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const curatedThemeByTitle: Record<string, Omit<FeaturedTheme, 'key' | 'curated'>> = {
  'lap trinh web tu nen tang': {
    paper: '#dce8df', ink: '#122b31', accent: '#ff6d4a', secondary: '#6cb9b0',
    world: '#173c42', worldDeep: '#071c25', worldGlow: '#65c8bc',
    layout: 'grid', motif: 'circuit', keyword: 'FOUNDATION',
  },
  'typescript thuc hanh': {
    paper: '#13202a', ink: '#e5fbff', accent: '#4ed8e7', secondary: '#5368ff',
    world: '#153645', worldDeep: '#07131c', worldGlow: '#3bd8ee',
    layout: 'vertical', motif: 'circuit', keyword: 'SYSTEM',
  },
  'ngay mai bat dau hom nay': {
    paper: '#eee3cc', ink: '#172b3b', accent: '#e8653c', secondary: '#d8a83e',
    world: '#29443d', worldDeep: '#0b1d24', worldGlow: '#db764a',
    layout: 'crop', motif: 'sunrise', keyword: 'BEGIN',
  },
  'tu duy thiet ke san pham': {
    paper: '#f2d8c7', ink: '#27221f', accent: '#d64032', secondary: '#725cff',
    world: '#603a38', worldDeep: '#1d1720', worldGlow: '#ef775e',
    layout: 'anchor', motif: 'blocks', keyword: 'FORM',
  },
  'mot trang sach moi ngay': {
    paper: '#f0e5ce', ink: '#421f2b', accent: '#a73347', secondary: '#d3a04b',
    world: '#522c38', worldDeep: '#1c111b', worldGlow: '#bd5264',
    layout: 'serif', motif: 'folio', keyword: 'RITUAL',
  },
};

const fallbackThemes: Array<Omit<FeaturedTheme, 'key' | 'curated'>> = [
  { paper: '#d9dfcc', ink: '#19362f', accent: '#df6f45', secondary: '#708d71', world: '#355248', worldDeep: '#101e1d', worldGlow: '#b7a066', layout: 'serif', motif: 'folio', keyword: 'EDITION' },
  { paper: '#e5d6c4', ink: '#3a2022', accent: '#a83642', secondary: '#cb884f', world: '#573039', worldDeep: '#1d1118', worldGlow: '#b9505f', layout: 'crop', motif: 'sunrise', keyword: 'STORY' },
  { paper: '#171d21', ink: '#f0ede2', accent: '#ef4f3d', secondary: '#d7bd72', world: '#323538', worldDeep: '#101315', worldGlow: '#d75b45', layout: 'grid', motif: 'blocks', keyword: 'OBJECT' },
  { paper: '#d8e5e8', ink: '#123044', accent: '#317f9d', secondary: '#e29c3f', world: '#254b5a', worldDeep: '#0a202a', worldGlow: '#54a9b7', layout: 'vertical', motif: 'portal', keyword: 'IDEA' },
  { paper: '#eadfc7', ink: '#24301e', accent: '#667d38', secondary: '#bd6947', world: '#44533a', worldDeep: '#141d17', worldGlow: '#91a65b', layout: 'anchor', motif: 'folio', keyword: 'FIELD' },
];

const hashBook = (book: Book, index: number) => {
  const source = `${book.id}:${book.title}:${book.category}:${index}`;
  let hash = 0;
  for (let position = 0; position < source.length; position += 1) hash = ((hash << 5) - hash + source.charCodeAt(position)) | 0;
  return Math.abs(hash);
};

export function getFeaturedTheme(book: Book, index = 0): FeaturedTheme {
  const titleKey = normalize(book.title);
  const curated = curatedThemeByTitle[titleKey];
  const theme = curated || fallbackThemes[hashBook(book, index) % fallbackThemes.length];
  return { ...theme, key: curated ? titleKey.replace(/ /g, '-') : `generated-${hashBook(book, index) % fallbackThemes.length}`, curated: Boolean(curated) };
}

export function themeVariables(theme: FeaturedTheme): CSSProperties {
  return {
    '--cover-paper': theme.paper,
    '--cover-ink': theme.ink,
    '--cover-accent': theme.accent,
    '--cover-secondary': theme.secondary,
    '--world-color': theme.world,
    '--world-deep': theme.worldDeep,
    '--world-glow': theme.worldGlow,
  } as CSSProperties;
}
