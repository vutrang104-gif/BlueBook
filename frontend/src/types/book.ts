export interface Book { id: number; title: string; author: string; description: string; price: number; stock: number; category: string | null; category_slug?: string; image_url?: string | null; images: string[]; }
export interface RecommendedBook extends Book { recommendation_score: number; recommendation_reason: string; }
export interface RecommendationResult { personalized: boolean; items: RecommendedBook[]; }
export interface BookPage { items: Book[]; total: number; page: number; limit: number; }
export interface Category { id: number; name: string; slug: string; book_count: number; }
