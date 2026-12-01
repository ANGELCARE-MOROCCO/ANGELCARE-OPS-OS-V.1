"use client";
import {ApprovedOfferCard} from '../approved-cards/ApprovedOfferCard'
import { ManagedImage } from "../marketplace-imagery/ManagedImage";
import { ImageryContext } from "../marketplace-imagery/Runtime";
import Link from "next/link";
import { useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Heart,
  GitCompareArrows,
  ImageOff,
  Sparkles,
} from "lucide-react";
import type { CatalogLocale, DiscoveryItem } from "../catalog-discovery/types";
import { journeyForItem, journeyLabel } from "../conversion-universe/content";
import { C, tr } from "./content";
import {
  availabilityLabel,
  itemHref,
  offerMedia,
  priceLabel,
  unavailable,
} from "./contract";
import type { Selections } from "./useSelections";
import s from "./storefront.module.css";

export function Photo({
  slot,
  src,
  alt = "",
  contain = false,
  priority = false,
}: {
  slot?: string;
  src: string | null;
  alt?: string;
  contain?: boolean;
  priority?: boolean;
}) {
  const imagery = useContext(ImageryContext);
  const fullSlot = slot && (slot.startsWith(imagery.page + ".") ? slot : imagery.page + "." + slot);
  const managed = !!(fullSlot && imagery.config.slots[fullSlot]);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src, managed]);
  const safe = offerMedia(src);
  return (
    <div
      className={contain ? s.offerPhoto : s.editorialPhoto}
      data-media-fit={contain ? "contain" : "cover"}
    >
      {safe && (!failed || managed) ? (
        <ManagedImage slot={slot}
          src={safe}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          onError={() => { if (!managed) setFailed(true); }}
        />
      ) : (
        <div className={s.mediaEmpty}>
          <ImageOff aria-hidden="true" />
          <span>{alt}</span>
        </div>
      )}
    </div>
  );
}
export function Action({
  href,
  children,
  soft = false,
  onClick,
}: {
  href: string;
  children: ReactNode;
  soft?: boolean;
  onClick?: () => void;
}) {
  return (
    <Link
      className={soft ? s.softAction : s.action}
      href={href}
      onClick={onClick}
    >
      {children}
      <ArrowUpRight size={18} aria-hidden="true" />
    </Link>
  );
}
export function Head({
  number,
  title,
  lead,
  children,
}: {
  number: string;
  title: string;
  lead?: string;
  children?: ReactNode;
}) {
  return (
    <header className={s.sectionHead}>
      <div>
        <span className={s.index}>
          {number}
          <i />
        </span>
        <h2>{title}</h2>
        {lead ? <p>{lead}</p> : null}
      </div>
      {children ? <div className={s.headActions}>{children}</div> : null}
    </header>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className={s.empty}>
      <Sparkles aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}
export function OfferCard({item,locale,selections,large=false}:{item:DiscoveryItem;locale:CatalogLocale;selections:Selections;large?:boolean}){
 const href=itemHref(item,locale)
 return <ApprovedOfferCard item={item} locale={locale} href={href} saved={selections.saved.includes(item.id)} compared={selections.compared.includes(item.id)} busy={selections.pending.includes(`saved:${item.id}`)} compareBusy={selections.pending.some(key=>key.startsWith('compare:'))} onSave={()=>void selections.select(item.id,'saved')} onCompare={()=>void selections.select(item.id,'compare')} onNavigate={()=>selections.remember(item.id)} image={<Photo src={item.media_url} alt={item.name} contain/>} dataAttributes={{'data-offer-id':item.id,'data-kind':item.kind,'data-large':large,'data-unavailable':unavailable(item)}}/>
}

export function Rail({
  id,
  locale,
  children,
}: {
  id: string;
  locale: CatalogLocale;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (direction: number) => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    ref.current?.scrollBy({
      left:
        direction *
        (locale === "ar" ? -1 : 1) *
        (ref.current.clientWidth * 0.8),
      behavior: reduced ? "instant" : "smooth",
    });
  };
  return (
    <div className={s.railWrap}>
      <div className={s.railTools}>
        <button
          type="button"
          aria-label={tr(C.previous, locale)}
          aria-controls={id}
          onClick={() => scroll(-1)}
        >
          <ArrowLeft size={18} />
        </button>
        <button
          type="button"
          aria-label={tr(C.next, locale)}
          aria-controls={id}
          onClick={() => scroll(1)}
        >
          <ArrowRight size={18} />
        </button>
      </div>
      <div className={s.rail} id={id} ref={ref}>
        {children}
      </div>
    </div>
  );
}
