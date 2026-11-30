export type Review = { id: number; author: string; rating: number; title: string; body: string; units: number | null; createdAt: string };
/** `dist`: cantidad de opiniones con 5, 4, 3, 2 y 1 estrellas. */
export type ReviewSummary = { count: number; average: number; dist: number[] };
export type ProductReviews = { summary: ReviewSummary; reviews: Review[] };
export type ReviewStatus = 'pendiente' | 'publicada' | 'rechazada';
export type ReviewDraft = { rating: number; author: string; title: string; body: string };
/** Lo que el visitante puede hacer en la sección de opiniones. */
export type ReviewViewer = { signedIn: boolean; eligible: boolean; units: number | null; mine: (ReviewDraft & { status: ReviewStatus }) | null };
export type AdminReview = Review & { productId: number; product: string; status: ReviewStatus };
