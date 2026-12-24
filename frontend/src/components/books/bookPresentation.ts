import type { Book } from '../../types/book';

const assets = '/bluebook/version-a';

function catalogKey(value: string) {
  return value.toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replaceAll('đ', 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

type BookPresentation = {
  author: string;
  authorAliases?: string[];
  color: string;
  catalogColor?: string;
  cover: string;
  artwork?: 'orange' | 'midnight' | 'landscape';
};

// Figma Page 01 groups book details and quick views by the same catalog titles.
const presentations: Record<string, BookPresentation> = {
  'cay-cam-ngot-cua-toi': { author: 'jose-mauro-de-vasconcelos', color: '#f2dece', catalogColor: '#f0e5ce', cover: `${assets}/home/orange-book.png`, artwork: 'orange' },
  'thu-vien-nua-dem': { author: 'matt-haig', color: '#203945', catalogColor: '#e5ede9', cover: `${assets}/home/midnight-book.png`, artwork: 'midnight' },
  'dieu-ky-dieu-cua-tiem-tap-hoa-namiya': { author: 'higashino-keigo', color: '#dce5f5', catalogColor: '#e2e9f6', cover: `${assets}/home/namiya-book.png` },
  'mot-thoang-ta-ruc-ro-o-nhan-gian': { author: 'ocean-vuong', color: '#f2e2dd', catalogColor: '#f6e6dd', cover: `${assets}/book-covers/mot-thoang-ta-ruc-ro-o-nhan-gian.png` },
  'rung-na-uy': { author: 'haruki-murakami', color: '#e3eaf1', catalogColor: '#e6e9f2', cover: `${assets}/book-covers/rung-na-uy.png` },
  'nha-gia-kim': { author: 'paulo-coelho', color: '#e9dccc', catalogColor: '#e7e2d9', cover: `${assets}/home/alchemist-book.png` },
  'buoc-cham-lai-giua-the-gian-voi-va': { author: 'hae-min', color: '#ebe9d9', catalogColor: '#f4e8d6', cover: `${assets}/book-covers/buoc-cham-lai-giua-the-gian-voi-va.png` },
  'tu-duy-nhanh-va-cham': { author: 'daniel-kahneman', color: '#f1e3d7', catalogColor: '#e9e7f3', cover: `${assets}/book-covers/tu-duy-nhanh-va-cham.png` },
  'tuoi-tre-dang-gia-bao-nhieu': { author: 'rosie-nguyen', color: '#e7e6f6', cover: `${assets}/book-covers/tuoi-tre-dang-gia-bao-nhieu.png` },
  'thay-doi-ti-hon-hieu-qua-bat-ngo': { author: 'james-clear', color: '#efe7d6', cover: `${assets}/home/habits-book.png` },
  'dam-bi-ghet': { author: 'kishimi-ichiro-koga-fumitake', color: '#ebecdf', cover: `${assets}/book-covers/dam-bi-ghet.png` },
  'tam-ly-hoc-ve-tien': { author: 'morgan-housel', color: '#f5e7c8', cover: `${assets}/home/money-book.png` },
  'tu-tot-den-vi-dai': { author: 'jim-collins', color: '#e2ebf2', cover: `${assets}/book-covers/tu-tot-den-vi-dai.png` },
  'tiep-thi-5-0': { author: 'philip-kotler-hermawan-kartajaya-iwan-setiawan', authorAliases: ['hermawan-kartajaya-iwan-setiawan-philip-kotler'], color: '#e8e2dc', cover: `${assets}/book-covers/tiep-thi-5-0.png` },
  'khoi-nghiep-tinh-gon': { author: 'eric-ries', color: '#e1e8e6', cover: `${assets}/book-covers/khoi-nghiep-tinh-gon.png` },
  'toi-tu-hoc': { author: 'thu-giang-nguyen-duy-can', color: '#eaded9', cover: `${assets}/home/self-study-book.png` },
  'english-grammar-in-use': { author: 'raymond-murphy', color: '#e0ebf9', cover: `${assets}/book-covers/english-grammar-in-use.png` },
  'hoc-cach-hoc': { author: 'barbara-oakley-terrence-sejnowski-alistair-mcconville', authorAliases: ['alistair-mcconville-barbara-oakley-terrence-sejnowski'], color: '#ebdeeb', cover: `${assets}/book-covers/hoc-cach-hoc.png` },
  'vu-tru': { author: 'carl-sagan', color: '#dce8ec', cover: `${assets}/home/cosmos-book.png` },
  'sapiens-luoc-su-loai-nguoi': { author: 'yuval-noah-harari', color: '#efe8d9', cover: `${assets}/home/sapiens-book.png` },
  'ngan-nam-ao-mu': { author: 'tran-quang-duc', color: '#e9d7c9', catalogColor: '#efe3d9', cover: `${assets}/home/ao-mu-book.png` },
  'nhung-tu-nhan-cua-dia-ly': { author: 'tim-marshall', color: '#ecede1', catalogColor: '#e6edf0', cover: `${assets}/book-covers/nhung-tu-nhan-cua-dia-ly.png` },
  'hoang-tu-be': { author: 'antoine-de-saint-exupery', color: '#e6e5f7', catalogColor: '#ede4d7', cover: `${assets}/book-covers/hoang-tu-be.png` },
  'chuyen-con-meo-day-hai-au-bay': { author: 'luis-sepulveda', color: '#d6e7ed', catalogColor: '#e8edf6', cover: `${assets}/home/seagull-book.png` },
  'chu-sau-hau-an': { author: 'eric-carle', color: '#f4e6ce', catalogColor: '#efeada', cover: `${assets}/book-covers/chu-sau-hau-an.png`, artwork: 'landscape' },
  'mieng-ngon-ha-noi': { author: 'vu-bang', color: '#ecd9c4', catalogColor: '#f2e1d6', cover: `${assets}/book-covers/mieng-ngon-ha-noi.png` },
  'nhung-cach-thay': { author: 'john-berger', color: '#cbdaf0', catalogColor: '#dfe6f7', cover: `${assets}/home/seeing-book.png` },
  'nghe-thuat-bai-tri-cua-nguoi-nhat': { author: 'marie-kondo', color: '#efe2d7', catalogColor: '#f1e7df', cover: `${assets}/book-covers/nghe-thuat-bai-tri-cua-nguoi-nhat.png` },
};

export function getBookPresentation(book: Pick<Book, 'title' | 'author'>) {
  const presentation = presentations[catalogKey(book.title)];
  const author = catalogKey(book.author);
  if (!presentation || !author) return undefined;
  return author === presentation.author || presentation.author.startsWith(`${author}-`) || presentation.authorAliases?.includes(author) ? presentation : undefined;
}

export function curatedBookCover(title: string) {
  return presentations[catalogKey(title)]?.cover;
}
