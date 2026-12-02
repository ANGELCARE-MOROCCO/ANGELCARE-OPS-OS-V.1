"use client";
import { KidFlixExperienceCard360 } from "./card360/KidFlixExperienceCard360";
import Link from "next/link";
import { path, world, tr, type Resource, type Locale } from "./catalogue";
import { useGuest } from "./continuity";
import { I } from "./Icons";
import { HomeArtwork } from "./HomeArtwork";
import { topicHref, type DiscoveryTopic } from "./reference-content";
import type { Item } from "./storefronts/model";
import { FactsView } from "./storefronts/elements";
import s from "./reference.module.css";

export function ReferenceCard({resource:r,locale,onPreview}:{resource:Resource;locale:Locale;onPreview?:(item:Item)=>void}){return <KidFlixExperienceCard360 item={r} locale={locale} onPreview={onPreview&&"facts" in r?()=>onPreview(r as Item):undefined}/>}
export function TopicCard({
  topic,
  locale,
  compact = false,
}: {
  topic: DiscoveryTopic;
  locale: Locale;
  compact?: boolean;
}) {
  return (
    <Link
      className={`${s.topicCard} ${compact ? s.compactTopic : ""}`}
      href={topicHref(topic, locale)}
      data-editorial-topic={topic.id}
    >
      <div className={s.topicImage}>
        <HomeArtwork
          src={topic.image}
          alt=""
          width={600}
          height={400}
          loading="lazy"
        />
        <span>
          <I name={world(topic.family)!.icon} size={12} />
          {tr(["Topic search", "Recherche thématique", "بحث موضوعي"], locale)}
        </span>
      </div>
      <strong>{tr(topic.title, locale)}</strong>
      <small>
        {tr(
          ["Explore resources", "Explorer les ressources", "استكشف الموارد"],
          locale,
        )}
        <I name="ArrowRight" size={12} />
      </small>
    </Link>
  );
}
