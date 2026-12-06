"use client";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ComponentType,
  type ImgHTMLAttributes,
} from "react";
import {
  PARTNER_PROSPECTS,
  CUSTOMER_PROSPECTS,
  RAIL_COPY,
  railSlot,
  railDuration,
  type LogoReference,
  type RailLocale,
} from "./model";
import s from "./reference-rails.module.css";
export type LogoImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  slot?: string;
};
export function LocalLogoImage({ slot, ...props }: LogoImageProps) {
  return <img {...props} />;
}
function Logo({
  item,
  slot,
  eager,
  Image,
}: {
  item: LogoReference;
  slot?: string;
  eager: boolean;
  Image: ComponentType<LogoImageProps>;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <li className={s.item} data-reference-id={item.id}>
      <span className={s.identity} title={item.name}>
        {failed ? (
          <span className={s.initial} aria-hidden="true">
            {item.label.slice(0, 1)}
          </span>
        ) : (
          <Image
            slot={slot}
            src={item.logo}
            alt=""
            width={32}
            height={32}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            onError={() => setFailed(true)}
          />
        )}
        <span className={s.name}>{item.label}</span>
      </span>
    </li>
  );
}
function Rail({
  items,
  title,
  eyebrow,
  group,
  page,
  eager,
  Image,
}: {
  items: LogoReference[];
  title: string;
  eyebrow: string;
  group: "partners" | "customers";
  page: string;
  eager: boolean;
  Image: ComponentType<LogoImageProps>;
}) {
  const heading = "reference-" + group + "-title";
  return (
    <section
      className={s.row}
      aria-labelledby={heading}
      data-reference-rail={group}
    >
      <div className={s.label}>
        <span>{eyebrow}</span>
        <h2 id={heading}>{title}</h2>
      </div>
      <div className={s.window} dir="ltr">
        <div
          className={s.track}
          data-reference-feed={group}
          style={
            {
              "--duration": railDuration(items.length) + "s",
              "--mobile-duration": railDuration(items.length, 152) + "s",
            } as CSSProperties
          }
        >
          <ul className={s.group} aria-label={title}>
            {items.map((item) => (
              <Logo
                key={item.id}
                item={item}
                slot={railSlot(page, group, item.id)}
                eager={eager}
                Image={Image}
              />
            ))}
          </ul>
          <ul className={s.group} aria-hidden="true" inert>
            {items.map((item) => (
              <Logo
                key={item.id}
                item={item}
                slot={railSlot(page, group, item.id)}
                eager={eager}
                Image={Image}
              />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
/** Pure CSS continuous feed: no controls, hover pause, focus pause, drag pause or restart timers. */
export function ReferenceLogoRails({
  locale,
  page,
  Image = LocalLogoImage,
}: {
  locale: RailLocale;
  page: string;
  Image?: ComponentType<LogoImageProps>;
}) {
  const copy = RAIL_COPY[locale],
    root = useRef<HTMLDivElement>(null),
    [eager, setEager] = useState(false);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setEager(true);
          observer.disconnect();
        }
      },
      { rootMargin: "800px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={root}
      className={s.rails}
      data-reference-logo-rails="r1"
      data-relationship-status="confirmed"
      dir={locale === "ar" ? "rtl" : "ltr"}
      lang={locale}
      aria-label={copy.label}
    >
      <Rail
        page={page}
        group="partners"
        items={PARTNER_PROSPECTS}
        title={copy.partners}
        eyebrow={copy.network}
        eager={eager}
        Image={Image}
      />
      <Rail
        page={page}
        group="customers"
        items={CUSTOMER_PROSPECTS}
        title={copy.customers}
        eyebrow={copy.organisations}
        eager={eager}
        Image={Image}
      />
      <p className={s.notice}>{copy.notice}</p>
    </div>
  );
}
