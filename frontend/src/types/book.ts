export interface AuthorSummary { id: number; name: string; slug: string; avatar_url: string | null; is_active: boolean; }
export interface Book { category_is_active?:boolean; release_at?:string|null; release_status?:'on_sale'|'scheduled'|'cancelled'; is_upcoming?:boolean; is_purchasable?:boolean; id: number; title: string; author: string; author_ids: number[]; authors: AuthorSummary[]; description: string; price: number; stock: number; category: string | null; category_slug?: string; image_url?: string | null; images: string[]; is_active?: boolean; average_rating?:number;review_count?:number;completed_sales_count?:number;relevance_score?:number }
export interface RecommendedBook extends Book { recommendation_score: number; recommendation_reason: string; }
export interface RecommendationResult { personalized: boolean; items: RecommendedBook[]; }
export interface BookPage { items: Book[]; total: number; page: number; limit: number; }
export interface Category { id: number; name: string; slug: string; book_count: number; }
