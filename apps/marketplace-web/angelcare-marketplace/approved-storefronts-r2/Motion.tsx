"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import type { CatalogLocale, DiscoveryItem } from "../catalog-discovery/types";
import { OfferCard } from "../storefront-immersive/ExperienceUI";
import type { Selections } from "../storefront-immersive/useSelections";
import { Photo } from "./Photo";
import { campaignBody } from "./discovery";
import { L } from "./interaction";
import { localized, type Campaign, type Profile, unique } from "./model";
import s from "./storefront.module.css";
export function OfferRail({
  items,
  locale,
  selections,
  label,
  id,
  motion = true,
}: {
  items: readonly DiscoveryItem[];
  locale: CatalogLocale;
  selections: Selections;
  label: string;
  id: string;
  motion?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null),
    paused = useRef(0),
    [stopped, setStopped] = useState(false),
    drag = useRef<{ x: number; scroll: number; moved: boolean } | null>(null);
  const rows = unique(items).slice(0, 20),
    keys = rows.map((x) => x.id).join("|");
  const pause = () => {
    paused.current = performance.now() + 5000;
  };
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false,
      frame = 0,
      last = 0,
      remainder = 0;
    const observer = new IntersectionObserver(
      (v) => {
        visible = v[0]?.isIntersecting ?? false;
      },
      { rootMargin: "80px" },
    );
    observer.observe(node);
    const tick = (now: number) => {
      const delta = last ? Math.min(64, now - last) : 0;
      last = now;
      if (
        motion &&
        !stopped &&
        !reduce.matches &&
        visible &&
        !document.hidden &&
        now > paused.current &&
        !node.matches(":hover") &&
        !node.contains(document.activeElement) &&
        !drag.current
      ) {
        const max = node.scrollWidth - node.clientWidth;
        if (max > 1) {
          // Preserve subpixel movement: scrollLeft is integer-rounded in some browsers.
          remainder += delta * 0.014;
          const step = Math.floor(remainder);
          if (step) {
            remainder -= step;
            node.scrollLeft =
              node.scrollLeft >= max - 1 ? 0 : node.scrollLeft + step;
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [keys, motion, stopped]);
  const move = (step: number) => {
    pause();
    const node = ref.current;
    if (node)
      node.scrollBy({
        left: step * node.clientWidth * 0.75,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  };
  return (
    <div className={s.railWrap} data-approved-rail={id}>
      <div
        id={id}
        className={s.rail}
        dir="ltr"
        role="region"
        aria-label={label}
        tabIndex={0}
        ref={ref}
        onWheel={pause}
        onFocusCapture={pause}
        onTouchStart={pause}
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          pause();
          if (
            e.pointerType === "mouse" &&
            e.button === 0 &&
            !(e.target as HTMLElement).closest("button")
          )
            drag.current = {
              x: e.clientX,
              scroll: e.currentTarget.scrollLeft,
              moved: false,
            };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          if (Math.abs(dx) > 6) {
            d.moved = true;
            e.currentTarget.scrollLeft = d.scroll - dx;
          }
        }}
        onPointerLeave={() => {
          drag.current = null;
        }}
        onPointerUp={() => {
          if (!drag.current?.moved) drag.current = null;
        }}
        onClickCapture={(e) => {
          if (drag.current?.moved) {
            e.preventDefault();
            e.stopPropagation();
            drag.current = null;
          }
        }}
        onKeyDown={(e) => {
          pause();
          if (
            e.target === e.currentTarget &&
            ["ArrowRight", "ArrowLeft"].includes(e.key)
          ) {
            e.preventDefault();
            move(e.key === "ArrowRight" ? 1 : -1);
          }
        }}
      >
        {rows.map((item) => (
          <div className={s.cardSlot} key={item.id}>
            <div className={s.cardScale}>
              <OfferCard item={item} locale={locale} selections={selections} />
            </div>
          </div>
        ))}
      </div>
      <div className={s.railControls}>
        <button
          type="button"
          onClick={() => move(-1)}
          aria-controls={id}
          aria-label={
            L(locale, "Précédent", "Previous", "السابق") + " · " + label
          }
        >
          <ArrowLeft />
        </button>
        <button
          type="button"
          onClick={() => move(1)}
          aria-controls={id}
          aria-label={L(locale, "Suivant", "Next", "التالي") + " · " + label}
        >
          <ArrowRight />
        </button>
        <button
          type="button"
          onClick={() => setStopped((v) => !v)}
          aria-pressed={stopped}
          aria-label={
            L(
              locale,
              stopped ? "Reprendre le défilement" : "Pause du défilement",
              stopped ? "Resume motion" : "Pause motion",
              stopped ? "استئناف الحركة" : "إيقاف الحركة",
            ) +
            " · " +
            label
          }
        >
          {stopped ? <Play /> : <Pause />}
        </button>
      </div>
    </div>
  );
}
export function CampaignBanner({
  profile,
  campaignIndex,
  locale,
  motion,
  action,
}: {
  profile: Profile;
  campaignIndex: number;
  locale: CatalogLocale;
  motion: boolean;
  action: ReactNode;
}) {
  const [index, setIndex] = useState(0),
    [paused, setPaused] = useState(false),
    [hovered, setHovered] = useState(false),
    ref = useRef<HTMLElement>(null),
    touch = useRef<{ x: number; y: number } | null>(null),
    [visible, setVisible] = useState(false);
  const slide = campaignIndex % 2 === 0,
    scenes = [
      profile.campaigns[campaignIndex],
      profile.campaigns[(campaignIndex + 1) % profile.campaigns.length],
      profile.campaigns[(campaignIndex + 2) % profile.campaigns.length],
    ];
  const campaign: Campaign = scenes[index];
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver((v) =>
      setVisible(v[0]?.isIntersecting ?? false),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (
      !slide ||
      !motion ||
      paused ||
      hovered ||
      !visible ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = setInterval(() => {
      if (!document.hidden && !ref.current?.contains(document.activeElement))
        setIndex((v) => (v + 1) % 3);
    }, 7500);
    return () => clearInterval(timer);
  }, [slide, motion, paused, hovered, visible]);
  const select = (n: number) => {
    setPaused(true);
    setIndex((n + 3) % 3);
  };
  return (
    <section
      ref={ref}
      className={s.campaign}
      data-approved-campaign={profile.campaigns[campaignIndex].key}
      data-tone={campaign.tone}
      data-layout={campaignIndex % 3}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={(e) => {
        const p = e.touches[0];
        touch.current = { x: p.clientX, y: p.clientY };
      }}
      onTouchEnd={(e) => {
        const p = e.changedTouches[0],
          a = touch.current;
        if (
          a &&
          Math.abs(p.clientX - a.x) > 50 &&
          Math.abs(p.clientY - a.y) < 35
        )
          select(index + (p.clientX < a.x ? 1 : -1));
        touch.current = null;
      }}
      onKeyDown={(e) => {
        if (
          e.target === e.currentTarget &&
          ["ArrowLeft", "ArrowRight"].includes(e.key)
        ) {
          e.preventDefault();
          select(index + (e.key === "ArrowRight" ? 1 : -1));
        }
      }}
      tabIndex={slide ? 0 : undefined}
      aria-roledescription={
        slide ? L(locale, "Carrousel", "Carousel", "عارض شرائح") : undefined
      }
      aria-label={localized(profile.campaigns[campaignIndex].title, locale)}
    >
      <div className={s.campaignPhoto}>
        <Photo
          world={profile.key}
          name={campaign.image}
          slot={"campaign-" + campaign.key}
          alt=""
        />
      </div>
      <div className={s.campaignCopy}>
        <h2>{localized(campaign.title, locale)}</h2>
        <p>
          {localized(
            campaignBody(
              profile,
              (campaignIndex + index) % profile.campaigns.length,
            ),
            locale,
          )}
        </p>
        {action}
      </div>
      {slide ? (
        <>
          <button
            type="button"
            className={s.prev}
            aria-label={L(
              locale,
              "Campagne précédente",
              "Previous campaign",
              "الحملة السابقة",
            )}
            onClick={() => select(index - 1)}
          >
            <ArrowLeft />
          </button>
          <button
            type="button"
            className={s.next}
            aria-label={L(
              locale,
              "Campagne suivante",
              "Next campaign",
              "الحملة التالية",
            )}
            onClick={() => select(index + 1)}
          >
            <ArrowRight />
          </button>
          <div className={s.dots}>
            {scenes.map((c, i) => (
              <button
                type="button"
                key={c.key}
                aria-current={index === i ? "true" : undefined}
                aria-label={localized(c.title, locale)}
                onClick={() => select(i)}
              />
            ))}
            <button
              type="button"
              className={s.pause}
              aria-pressed={paused}
              aria-label={L(
                locale,
                paused ? "Reprendre les campagnes" : "Pause des campagnes",
                paused ? "Resume campaigns" : "Pause campaigns",
                paused ? "استئناف الحملات" : "إيقاف الحملات",
              )}
              onClick={() => setPaused((v) => !v)}
            >
              {paused ? <Play /> : <Pause />}
            </button>
          </div>
        </>
      ) : null}
    </section>
  );
}
