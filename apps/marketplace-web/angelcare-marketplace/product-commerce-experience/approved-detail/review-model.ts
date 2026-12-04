export type ReviewRow = {
    id: string;
    displayName: string;
    rating: number;
    body: string;
    locale: string;
    createdAt: string;
};
export type Reviews = {
    rating: number | null;
    count: number;
    distribution: number[] | null;
    rows: ReviewRow[];
    total: number;
    page: number;
    pageSize: number;
    nativeCount: number;
    baselineCount: number;
};
const obj = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
export function reviewInput(v: unknown) {
    const r = obj(v), name = typeof r.name === 'string' ? r.name.trim() : '', body = typeof r.body === 'string' ? r.body.trim() : '', locale = r.locale, requestKey = r.requestKey, rating = r.rating;
    if (!name || name.length > 80 || body.length < 10 || body.length > 2400 || !Number.isInteger(rating) || Number(rating) < 1 || Number(rating) > 5 || !['fr', 'en', 'ar'].includes(String(locale)) || typeof requestKey !== 'string' || !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(requestKey))
        throw Error('INVALID_REVIEW');
    return { name, body, rating: Number(rating), locale: locale as 'fr' | 'en' | 'ar', requestKey };
}
/** Metadata remains a separate baseline; it is never rewritten by native customer submissions. */
export function reviewBaseline(metadata: unknown) { const m = obj(metadata), raw = m.rating ?? m.review_rating ?? m.average_rating, r = raw === null || raw === undefined || raw === '' ? NaN : Number(raw), n = Number(m.review_count ?? m.reviews_count); return Number.isFinite(r) && r >= 0 && r <= 5 && Number.isSafeInteger(n) && n > 0 ? { rating: r, count: n } : { rating: null, count: 0 }; }
export function mergeReviewSummary(native: {
    rating: number | null;
    count: number;
    distribution: number[];
}, baseline: {
    rating: number | null;
    count: number;
}) { const count = native.count + baseline.count; return { rating: count ? ((native.rating || 0) * native.count + (baseline.rating || 0) * baseline.count) / count : null, count, nativeCount: native.count, baselineCount: baseline.count, distribution: baseline.count ? null : native.distribution }; }
