'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, MessageCircle, Star, RefreshCw } from 'lucide-react';
import { productRequest, productVisitor } from '../transport';
import type { ProductView } from '../model';
import { L } from './projection';
import type { Reviews } from './review-model';
import s from './approved-detail.module.css';
export function ProductReviews({ view, id, previewOnly = false, onSummary, subject = 'product' }: {
    view: Pick<ProductView, 'id' | 'slug' | 'locale' | 'rating' | 'reviewCount'>;
    subject?: 'product' | 'service' | 'course' | 'b2b';
    id: string;
    previewOnly?: boolean;
    onSummary?: (value: {
        rating: number | null;
        count: number;
    }) => void;
}) {
    const l = view.locale, [data, setData] = useState<Reviews | null>(null), [sort, setSort] = useState('newest'), [page, setPage] = useState(1), [star, setStar] = useState(0), [revision, setRevision] = useState(0), [error, setError] = useState(false), [loading, setLoading] = useState(true), [rating, setRating] = useState(0), [name, setName] = useState(''), [body, setBody] = useState(''), [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [sent, setSent] = useState(false), request = useRef(''), lock = useRef(false);
    const endpoint = '/api/angelcare-marketplace/public/' + (subject === 'b2b' ? 'solutions/' : subject === 'course' ? 'courses/' : subject === 'service' ? 'services/' : 'products/') + encodeURIComponent(view.slug) + '/reviews';
    useEffect(() => { setData(null); setPage(1); setStar(0); setSort('newest'); setName(''); setBody(''); setRating(0); setMessage(''); setSent(false); request.current = ''; }, [view.id]);
    useEffect(() => { const controller = new AbortController(); setLoading(true); setError(false); productRequest<Reviews>(endpoint + '?page=' + page + '&sort=' + sort + '&star=' + star, { signal: controller.signal }).then(next => { if (controller.signal.aborted)
        return; setData(next); onSummary?.({ rating: next.rating, count: next.count }); }).catch(() => { if (!controller.signal.aborted)
        setError(true); }).finally(() => { if (!controller.signal.aborted)
        setLoading(false); }); return () => controller.abort(); }, [endpoint, page, sort, star, revision, onSummary]);
    async function submit(event: FormEvent) { event.preventDefault(); if (lock.current)
        return; if (!rating) {
        setMessage(L(l, 'Choisissez une note.', 'Choose a rating.', 'اختر تقييماً.'));
        return;
    } if (previewOnly) {
        setMessage(L(l, 'Aperçu : aucun avis envoyé.', 'Preview: no review sent.', 'معاينة: لم يتم إرسال أي رأي.'));
        return;
    } lock.current = true; setBusy(true); setMessage(''); setSent(false); request.current ||= crypto.randomUUID(); try {
        const receipt = await productRequest<{
            recorded: boolean;
        }>(endpoint, { method: 'POST', headers: { 'x-marketplace-visitor': productVisitor() }, body: JSON.stringify({ rating, name, body, locale: l, requestKey: request.current }) });
        if (receipt.recorded !== true)
            throw Error('NO_REVIEW_RECEIPT');
        setSent(true);
        setMessage(L(l, 'Merci, votre avis a été enregistré.', 'Thank you. Your review has been recorded.', 'شكراً، تم تسجيل رأيك.'));
        setName('');
        setBody('');
        setRating(0);
        request.current = '';
        setStar(0);
        setSort('newest');
        setPage(1);
        setRevision(n => n + 1);
    }
    catch {
        setMessage(L(l, 'Votre avis n’a pas été confirmé. Votre texte est conservé, vous pouvez réessayer.', 'Your review was not confirmed. Your text is retained; please retry.', 'لم يتم تأكيد رأيك. تم الاحتفاظ بالنص ويمكنك المحاولة مجدداً.'));
    }
    finally {
        lock.current = false;
        setBusy(false);
    } }
    const count = data?.count ?? view.reviewCount, note = (subject==='course'||subject==='b2b')&&data ? data.rating : data?.rating ?? view.rating, distribution = data?.distribution ?? null, max = distribution ? Math.max(1, ...distribution) : 1;
    return <section className={s.section} id={id} data-product-reviews={subject==='product'?'r1':undefined} data-service-reviews={subject==='service'?'r1':undefined} data-course-reviews={subject==='course'?'r1':undefined} data-b2b-reviews={subject==='b2b'?'r1':undefined} aria-label={L(l, subject==='b2b'?'Avis sur cette solution':subject==='course'?'Avis sur cette formation':subject==='service'?'Avis sur cette prestation':'Avis clients', subject==='b2b'?'Reviews of this solution':subject==='course'?'Reviews of this course':subject==='service'?'Reviews of this service':'Customer reviews', subject==='b2b'?'آراء حول هذا الحل':subject==='course'?'آراء حول هذه الدورة':subject==='service'?'آراء حول هذه الخدمة':'آراء العملاء')}>
  <h2>{L(l, subject==='b2b'?'Avis sur cette solution':subject==='course'?'Avis sur cette formation':subject==='service'?'Avis sur cette prestation':'Avis clients', subject==='b2b'?'Reviews of this solution':subject==='course'?'Reviews of this course':subject==='service'?'Reviews of this service':'Customer reviews', subject==='b2b'?'آراء حول هذا الحل':subject==='course'?'آراء حول هذه الدورة':subject==='service'?'آراء حول هذه الخدمة':'آراء العملاء')}</h2><div className={s.reviews}>
   <div className={s.reviewSummary}><h3>{L(l, 'Note globale', 'Overall rating', 'التقييم العام')}</h3><strong>{note === null ? '—' : note.toLocaleString(l, { maximumFractionDigits: 1 })}<small> / 5</small></strong><div className={s.stars} aria-label={note === null ? L(l, 'Note non disponible', 'Rating unavailable', 'التقييم غير متاح') : note + ' / 5'}>{[1, 2, 3, 4, 5].map(n => <Star key={n} fill={note !== null && n <= Math.round(note) ? 'currentColor' : 'none'}/>)}</div><p>{count === null ? '—' : count.toLocaleString(l)} {L(l, 'avis publiés', 'published reviews', 'رأي منشور')}</p><div className={s.distribution}>{[5, 4, 3, 2, 1].map((n, i) => <button type="button" key={n} disabled={!distribution} aria-pressed={star === n} aria-label={L(l, 'Afficher les avis', 'Show reviews', 'عرض الآراء') + ' ' + n + ' / 5'} onClick={() => { setStar(star === n ? 0 : n); setPage(1); }}><span>{n}<Star /></span><i><b style={{ width: distribution ? (distribution[i] / max * 100) + '%' : '0%' }}/></i><small>{distribution ? distribution[i] : '—'}</small></button>)}</div>{star ? <button className={s.textButton} onClick={() => { setStar(0); setPage(1); }}>{L(l, 'Tous les avis', 'All ratings', 'جميع الآراء')}</button> : null}</div>
   <div className={s.reviewList} aria-busy={loading}><div className={s.reviewToolbar}><h3>{L(l, subject==='b2b'?'Les avis sur cette solution':subject==='course'?'Les avis sur cette formation':subject==='service'?'Les avis de cette prestation':'Les avis sur ce produit', subject==='b2b'?'Reviews of this solution':subject==='course'?'Reviews of this course':subject==='service'?'Reviews of this service':'Reviews of this product', subject==='b2b'?'آراء حول هذا الحل':subject==='course'?'آراء حول هذه الدورة':subject==='service'?'آراء حول هذه الخدمة':'آراء حول هذا المنتج')}</h3><select aria-label={L(l, 'Trier les avis', 'Sort reviews', 'ترتيب الآراء')} value={sort} onChange={e => { setSort(e.target.value); setPage(1); }}><option value="newest">{L(l, 'Les plus récents', 'Most recent', 'الأحدث')}</option><option value="highest">{L(l, 'Les mieux notés', 'Highest rated', 'الأعلى تقييماً')}</option><option value="lowest">{L(l, 'Les moins bien notés', 'Lowest rated', 'الأقل تقييماً')}</option></select></div>
   {data?.rows.length ? data.rows.map(row => <article className={s.customerReview} key={row.id}><header><b>{row.displayName}</b><time dateTime={row.createdAt}>{new Date(row.createdAt).toLocaleDateString(l)}</time><span aria-label={row.rating + ' / 5'}>{[1, 2, 3, 4, 5].map(n => <Star key={n} fill={n <= row.rating ? 'currentColor' : 'none'}/>)}</span></header><p dir="auto">{row.body}</p></article>) : <div className={s.reviewEmpty}><MessageCircle /><b>{L(l, 'Votre expérience peut aider à choisir', 'Your experience can help others choose', 'تجربتك قد تساعد الآخرين على الاختيار')}</b><p>{loading ? L(l, 'Chargement des avis…', 'Loading reviews…', 'جارٍ تحميل الآراء…') : error ? L(l, 'Les avis ne sont pas disponibles pour le moment.', 'Reviews are currently unavailable.', 'الآراء غير متاحة حالياً.') : count ? L(l, 'Les commentaires détaillés ne sont pas disponibles.', 'Detailed comments are not available.', 'التعليقات المفصلة غير متاحة.') : L(l, 'Aucun avis publié pour le moment.', 'No reviews published yet.', 'لا توجد آراء منشورة حالياً.')}</p></div>}
   {error ? <button className={s.textButton} onClick={() => setRevision(n => n + 1)}><RefreshCw />{L(l, 'Réessayer', 'Retry', 'المحاولة مجدداً')}</button> : null}{data && data.total > data.pageSize ? <nav className={s.reviewPages} aria-label={L(l, 'Pages des avis', 'Review pages', 'صفحات الآراء')}><button type="button" disabled={page === 1 || loading} onClick={() => setPage(n => n - 1)} aria-label={L(l, 'Précédent', 'Previous', 'السابق')}><ChevronLeft /></button><span>{page} / {Math.ceil(data.total / data.pageSize)}</span><button type="button" disabled={page * data.pageSize >= data.total || loading} onClick={() => setPage(n => n + 1)} aria-label={L(l, 'Suivant', 'Next', 'التالي')}><ChevronRight /></button></nav> : null}</div>
   <form className={s.reviewForm} onSubmit={submit} aria-busy={busy}><h3>{L(l, 'Donner mon avis', 'Write a review', 'إضافة رأيي')}</h3><fieldset disabled={busy}><legend>{L(l, 'Votre note', 'Your rating', 'تقييمك')}</legend><div className={s.ratingInput} role="radiogroup" aria-label={L(l, 'Votre note', 'Your rating', 'تقييمك')}>{[1, 2, 3, 4, 5].map(n => <label key={n}><input type="radio" name={id + '-rating'} value={n} checked={rating === n} onChange={() => { setRating(n); request.current = ''; }} required/><Star fill={n <= rating ? 'currentColor' : 'none'}/><span className={s.srOnly}>{n} / 5</span></label>)}</div></fieldset><input name="displayName" aria-label={L(l, 'Votre nom', 'Your name', 'اسمك')} placeholder={L(l, 'Votre nom', 'Your name', 'اسمك')} value={name} onChange={e => { setName(e.target.value); request.current = ''; }} maxLength={80} required disabled={busy}/><textarea name="review" aria-label={L(l, subject==='b2b'?'Votre expérience avec cette solution':subject==='course'?'Votre expérience avec cette formation':subject==='service'?'Votre expérience avec cette prestation':'Votre expérience avec ce produit', subject==='b2b'?'Your experience with this solution':subject==='course'?'Your experience with this course':subject==='service'?'Your experience with this service':'Your experience with this product', subject==='b2b'?'تجربتك مع هذا الحل':subject==='course'?'تجربتك مع هذه الدورة':subject==='service'?'تجربتك مع هذه الخدمة':'تجربتك مع هذا المنتج')} placeholder={L(l, subject==='b2b'?'Votre expérience avec cette solution':subject==='course'?'Votre expérience avec cette formation':subject==='service'?'Votre expérience avec cette prestation':'Votre expérience avec ce produit', subject==='b2b'?'Your experience with this solution':subject==='course'?'Your experience with this course':subject==='service'?'Your experience with this service':'Your experience with this product', subject==='b2b'?'تجربتك مع هذا الحل':subject==='course'?'تجربتك مع هذه الدورة':subject==='service'?'تجربتك مع هذه الخدمة':'تجربتك مع هذا المنتج')} value={body} onChange={e => { setBody(e.target.value); request.current = ''; }} minLength={10} maxLength={2400} required rows={2} disabled={busy}/><button className={s.primary} type="submit" disabled={busy}>{busy ? L(l, 'Envoi…', 'Sending…', 'جارٍ الإرسال…') : L(l, 'Envoyer mon avis', 'Submit review', 'إرسال رأيي')}</button>{message ? <p role={sent ? 'status' : 'alert'} className={sent ? s.success : s.formError}>{message}</p> : null}</form>
  </div>
 </section>;
}
