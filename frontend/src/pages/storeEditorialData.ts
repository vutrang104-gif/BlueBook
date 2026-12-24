export const editorialShelves = [
  { slug: 'van-hoc', title: 'Văn học', description: 'Từ khu vườn của Zezé đến căn tiệm nhận thư lúc nửa đêm.', columns: 'list',
    books: ['Cây cam ngọt của tôi', 'Thư viện nửa đêm', 'Điều kỳ diệu của tiệm tạp hóa Namiya', 'Một thoáng ta rực rỡ ở nhân gian', 'Rừng Na Uy', 'Nhà giả kim'] },
  { slug: 'tam-ly-ky-nang', title: 'Tâm lý & kỹ năng', description: 'Đọc chậm lại một chút để nhìn rõ cách mình suy nghĩ và hành động.', columns: 'list',
    books: ['Bước chậm lại giữa thế gian vội vã', 'Tư duy nhanh và chậm', 'Tuổi trẻ đáng giá bao nhiêu', 'Thay đổi tí hon, hiệu quả bất ngờ', 'Dám bị ghét'] },
  { slug: 'kinh-te-kinh-doanh', title: 'Kinh tế & kinh doanh', description: 'Từ những quyết định về tiền đến câu chuyện xây dựng một công ty.', columns: 'list',
    books: ['Tâm lý học về tiền', 'Từ tốt đến vĩ đại', 'Tiếp thị 5.0', 'Khởi nghiệp tinh gọn'] },
  { slug: 'giao-duc-ngoai-ngu', title: 'Giáo dục & ngoại ngữ', description: 'Ba cách bắt đầu: tự học, luyện ngữ pháp và tìm ra cách học hợp với mình.', columns: 'cards',
    books: ['Tôi tự học', 'English Grammar in Use', 'Học cách học'] },
  { slug: 'khoa-hoc-tri-thuc', title: 'Khoa học & tri thức', description: 'Một kệ sách đi từ những đường biên trên bản đồ đến tận các vì sao.', columns: 'list',
    books: ['Vũ trụ', 'Sapiens — Lược sử loài người', 'Ngàn năm áo mũ', 'Những tù nhân của địa lý'] },
  { slug: 'thieu-nhi', title: 'Thiếu nhi', description: 'Những chuyến đi vừa đủ dài cho một buổi đọc cùng nhau.', columns: 'cards',
    books: ['Hoàng tử bé', 'Chuyện con mèo dạy hải âu bay', 'Chú sâu háu ăn'] },
  { slug: 'doi-song-nghe-thuat', title: 'Đời sống & nghệ thuật', description: 'Nhìn lại những điều quen thuộc, từ món ăn Hà Nội đến góc nhà của mình.', columns: 'cards',
    books: ['Miếng ngon Hà Nội', 'Những cách thấy', 'Nghệ thuật bài trí của người Nhật'] },
] as const;

export const weekendTitles = [
  'Cây cam ngọt của tôi', 'Chuyện con mèo dạy hải âu bay', 'Nhà giả kim', 'Bước chậm lại giữa thế gian vội vã',
  'Thư viện nửa đêm', 'Miếng ngon Hà Nội',
];

export const readingPairs = [
  { slug: 'hai-the-gioi', title: 'Hai thế giới, một khoảng lặng', tone: '#f5d5c1', books: ['Cây cam ngọt của tôi', 'Thư viện nửa đêm'] },
  { slug: 'nhung-dieu-nho', title: 'Bắt đầu từ những điều nhỏ', tone: '#f5e5bb', books: ['Thay đổi tí hon, hiệu quả bất ngờ', 'Tôi tự học'] },
  { slug: 'loai-nguoi-den-vu-tru', title: 'Từ loài người đến vũ trụ', tone: '#c5deda', books: ['Vũ trụ', 'Sapiens — Lược sử loài người'] },
] as const;

export const editorialPaths = ['/discover', '/collections/weekend', '/new', '/bestselling', '/combos', '/about'];
export const isEditorialPath = (pathname: string) => editorialPaths.includes(pathname) || pathname.startsWith('/category/');

export const categoryMenuOrder = [
  'van-hoc', 'tieu-thuyet', 'truyen-ngan-tan-van', 'trinh-tham-kinh-di', 'ky-ao-vien-tuong', 'kinh-dien',
  'tam-ly-ky-nang', 'tam-ly-hoc', 'phat-trien-ban-than', 'giao-tiep-ung-xu', 'thoi-quen-nang-suat',
  'kinh-te-kinh-doanh', 'quan-tri-lanh-dao', 'marketing-ban-hang', 'tai-chinh-ca-nhan', 'khoi-nghiep',
  'giao-duc-ngoai-ngu', 'hoc-ngoai-ngu', 'sach-tham-khao', 'giao-trinh', 'phuong-phap-hoc-tap',
  'khoa-hoc-tri-thuc', 'khoa-hoc-pho-thong', 'cong-nghe', 'lich-su-van-hoa', 'triet-hoc-xa-hoi',
  'thieu-nhi', 'sach-tranh', 'truyen-thieu-nhi', 'kien-thuc-cho-tre', 'sach-tuong-tac',
  'doi-song-nghe-thuat', 'suc-khoe-doi-song', 'nghe-thuat-thiet-ke', 'am-thuc', 'gia-dinh-nuoi-day-con',
] as const;

const categoryAliases: Record<string, string> = { 'ky-nang': 'tam-ly-ky-nang', 'kinh-te': 'kinh-te-kinh-doanh', 'kinh-doanh': 'kinh-te-kinh-doanh', 'giao-duc': 'giao-duc-ngoai-ngu', 'khoa-hoc': 'khoa-hoc-tri-thuc', 'khoa-hoc-kham-pha': 'khoa-hoc-tri-thuc', 'nghe-thuat': 'doi-song-nghe-thuat', 'nghe-thuat-sang-tao': 'doi-song-nghe-thuat' };
export const categoryEditorialPath = (slug: string) => {
  const shelf = categoryAliases[slug] || slug;
  return editorialShelves.some(item => item.slug === shelf) ? `/category/${shelf}` : `/books?category=${encodeURIComponent(slug)}`;
};
