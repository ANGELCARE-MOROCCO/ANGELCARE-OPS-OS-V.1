"use client";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type ButtonHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { I } from "../Icons";
import type { Locale } from "../catalogue";
import { asset, obj, rows, str, type Row } from "./model";
import { local, t } from "./copy";
import s from "./detail.module.css";
import {useNativeView} from "./workspace/view-controls";
import {activePresentationElement} from "./workspace/use-immersive-stage";
import {acquirePresentationScrollLock} from "./workspace/scroll-lock";
import {displayFormat} from "./published-media";
import {usesApkPdfCompatibility} from "./apk-pdf-policy";
import {ApkPdfContext} from "./apk-pdf-context";
import {ApkPdfCompatibility} from "./ApkPdfCompatibility";
// Presentation hint, scoped to the Class Mode player only. Normal readers are unchanged.
export const ClassroomPresentationContext = createContext(false);

export interface PlayerProps {
  openPlayer?: () => void;
  classroomRequest?: number;
  openClassroom?: () => void;
  preview?: boolean;
  runAction?: (
    operation: string,
    input: Row,
    signal?: AbortSignal,
  ) => Promise<Row>;
  m: Row;
  d: Row;
  locale: Locale;
  engine: string;
  state: Row;
  update: (patch: Row) => void;
}
export function Button({
  children,
  icon,
  primary = false,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  icon?: string;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      {...props}
      className={`${primary ? s.primary : s.button} ${props.className || ""}`}
    >
      {icon ? <I name={icon} size={17} /> : null}
      {children}
    </button>
  );
}
export function Empty({ locale }: { locale: Locale }) {
  return (
    <div className={s.empty} role="status">
      <I name="BookOpen" size={30} />
      <p>{t("empty", locale)}</p>
    </div>
  );
}
export function ErrorNote({
  message,
  locale,
  retry,
}: {
  message?: string;
  locale: Locale;
  retry?: () => void;
}) {
  return (
    <div className={s.error} role="alert">
      <p>{message || t("error", locale)}</p>
      {retry ? <Button onClick={retry}>{t("retry", locale)}</Button> : null}
    </div>
  );
}
export function Pager({
  index,
  count,
  onChange,
  locale,
}: {
  index: number;
  count: number;
  onChange: (n: number) => void;
  locale: Locale;
}) {
  return (
    <div className={s.pager}>
      <Button
        icon="ChevronLeft"
        disabled={index <= 0}
        onClick={() => onChange(index - 1)}
        aria-label={t("previous", locale)}
      >
        {t("previous", locale)}
      </Button>
      <output aria-live="polite">
        {count ? index + 1 : 0} / {count}
      </output>
      <Button
        icon="ChevronRight"
        disabled={index >= count - 1}
        onClick={() => onChange(index + 1)}
        aria-label={t("next", locale)}
      >
        {t("next", locale)}
      </Button>
    </div>
  );
}
export function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div className={s.progress}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value)}
      >
        <span style={{ width: Math.max(0, Math.min(100, value)) + "%" }} />
      </div>
      <span>{label}</span>
    </div>
  );
}
export function Source({
  m,
  id,
  alt = "",
  className = "",
  primaryView = false,
  allowZoom = true,
  locale = m.editionLocale === "fr" ? "fr" : m.editionLocale === "ar" ? "ar" : "en",
}: {
  m: Row;
  id: unknown;
  alt?: string;
  className?: string;
  pdf?: boolean;
  primaryView?: boolean;
  allowZoom?: boolean;
  locale?: Locale;
}) {
  const a = asset(m, id),
    [failed, setFailed] = useState(false),
    [sourceRevision, setSourceRevision] = useState(0),
    [viewportZoom,setViewportZoom]=useState(1);
  const viewPort=useRef<HTMLDivElement>(null),format=displayFormat(a?.mime),isPdf=a?.mime==="application/pdf";
  const requestApk=useContext(ApkPdfContext);
  const [clientApk,setClientApk]=useState(false);
  useEffect(()=>{if(requestApk===null&&isPdf&&m.releaseId&&m.key)setClientApk(usesApkPdfCompatibility(navigator.userAgent));},[requestApk,isPdf,m.releaseId,m.key]);
  const apk=requestApk??clientApk;
  const apkPdf=isPdf&&apk===true&&!!m.releaseId&&!!m.key;
  const resetView=()=>{setViewportZoom(1);viewPort.current?.scrollTo({left:0,top:0})};
  useEffect(() => {setFailed(false);resetView()}, [id, a?.url]);
  useNativeView({enabled:primaryView,identity:String(id),format:failed?"":format,zoom:a&&!failed&&allowZoom?viewportZoom:undefined,min:1,max:3,zoomLabel:isPdf?"viewport":"content",step:delta=>setViewportZoom(v=>Math.max(1,Math.min(3,v+delta))),fit:a&&!failed&&allowZoom?resetView:undefined,fitLabel:isPdf?(locale==="fr"?"Largeur normale":locale==="ar"?"عرض عادي":"Reset width"):undefined});
  if (!a || failed)
    return (
      <div className={s.sourceMissing}>
        <I name="FileText" size={28} />
        <span>{alt}</span>
        {a&&failed?<Button onClick={()=>{setSourceRevision(v=>v+1);setFailed(false);}}>{t("retry",locale)}</Button>:null}
        <p>{locale === "fr" ? "La source est indisponible. Vérifiez le fichier lié à cette édition." : locale === "ar" ? "المصدر غير متاح. تحقق من الملف المرتبط بهذه النسخة." : "Source unavailable. Check the file bound to this edition."}</p>
      </div>
    );
  const publicImage = a.mime.startsWith("image/") && m.releaseId && m.key && typeof id === "string"
    ? "/api/kidflix/media?" + new URLSearchParams({ locale, key: m.key, asset: id, release: m.releaseId })
    : "";
  // This media binding comes from the authorized published edition.
  // Match the working admin-preview transport without an extra PDF proxy.
  const publicPdf = a.mime === "application/pdf" ? a.url : "";
  const rendered=a.mime.startsWith("image/") ? (
    <img
      key={a.url+":"+sourceRevision}
      className={className}
      src={publicImage || a.url}
      alt={alt || a.alt || ""}
      loading="lazy"
      draggable={false}
      onError={() => setFailed(true)}
    />
  ) : apkPdf ? (
    <ApkPdfCompatibility key={a.url+":"+id+":"+sourceRevision} locale={locale} alt={alt||"PDF"}
      href={typeof id==="string"?"/api/kidflix/pdf-compat?"+new URLSearchParams({locale,key:m.key,asset:id,release:m.releaseId}):""}/>
  ) : a.mime === "application/pdf" ? (
    <section className={s.pdfSource} data-kidflix-native-source="pdf" aria-label={alt || "PDF"}>
      <iframe key={a.url + ":" + sourceRevision}
        className={s.pdf}
        src={(publicPdf || a.url) + "#toolbar=1"}
        title={alt || "PDF"}
        loading="eager"
        onError={()=>setFailed(true)}
      />
      <div className={s.pdfSourceFooter}>
        <span>PDF</span>
        <a href={publicPdf || a.url} target="_blank" rel="noopener noreferrer">
          {locale === "fr" ? "Ouvrir le document" : locale === "ar" ? "فتح المستند" : "Open document"} <I name="ArrowUpRight" size={14}/>
        </a>
      </div>
    </section>
  ) : null;
  return primaryView?<div className={s.nativeViewPort} ref={viewPort} data-kidflix-source-viewport={isPdf?"pdf":"image"} data-zoomed={viewportZoom>1}><div className={s.nativeViewContent} style={{width:viewportZoom*100+"%"}}>{rendered}</div></div>:rendered;
}
export function Modal({
  title,
  locale,
  onClose,
  children,
  presentation = "standard",
}: {
  title: string;
  locale: Locale;
  onClose: () => void;
  children: ReactNode;
  presentation?: "standard" | "classroom";
}) {
  const ref = useRef<HTMLDivElement>(null),
    id = useId(),
    close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement,
      releaseScroll=acquirePresentationScrollLock();
    ref.current?.focus();
    const key = (e: KeyboardEvent) => {
      const dialogs=document.querySelectorAll("[data-kidflix-modal-root]");
      if(dialogs[dialogs.length-1]!==ref.current)return;
      if (e.key === "Escape") {e.preventDefault();close.current();return;}
      if (e.key === "Tab") {
        if(!ref.current)return;
        const nodes = [
            ...ref.current.querySelectorAll<HTMLElement>(
              'button:not(:disabled),a[href],input:not(:disabled),select,textarea,[tabindex="0"]',
            ),
          ].filter((n) => n.getClientRects().length),
          first = nodes[0],
          last = nodes[nodes.length - 1];
        if (!first) {
          e.preventDefault();
          return;
        }
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === ref.current)
        ) {
          e.preventDefault();
          last.focus();
        } else if (
          !e.shiftKey &&
          (document.activeElement === last ||
            document.activeElement === ref.current)
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      releaseScroll();
      document.removeEventListener("keydown", key);
      before?.isConnected && before.focus();
    };
  }, []);
  const rendered = (
    <div
      className={`${s.backdrop} ${presentation === "classroom" ? s.classroomBackdrop : ""}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        ref={ref}
        role="dialog"
        data-kidflix-modal-root
        aria-modal="true"
        aria-labelledby={id}
        tabIndex={-1}
        className={`${s.modal} ${presentation === "classroom" ? s.classroomModal : ""}`}
        dir={locale === "ar" ? "rtl" : "ltr"}
      >
        <header>
          <h2 id={id}>{title}</h2>
          <Button icon="X" onClick={onClose}>
            {t("close", locale)}
          </Button>
        </header>
        {children}
      </section>
    </div>
  );
  // All dialogs escape detail-page stacking contexts. The expanded reader
  // itself uses the existing immersive stage; no second PDF is mounted.
  return typeof document !== "undefined"
    ? createPortal(rendered, activePresentationElement()||document.body)
    : rendered;
}
export function Editorial({
  m,
  data,
  locale,
  depth = 0,
}: {
  m: Row;
  data: Row;
  locale: Locale;
  depth?: number;
}) {
  if (depth > 3) return null;
  const body = local(data, "body", locale),
    blocks = rows(data.sections).length
      ? rows(data.sections)
      : rows(data.blocks);
  return (
    <div className={s.editorial}>
      {body ? <p>{body}</p> : null}
      {blocks.map((b, i) => {
        const text = local(b, "text", locale),
          title = local(b, "title", locale),
          bound = obj(m.bindings?.records?.[b.contentId]);
        return (
          <section
            key={b.id || i}
            className={b.type === "callout" ? s.callout : undefined}
          >
            {title ? <h3>{title}</h3> : null}
            {b.type === "image" ? (
              <Source
                m={m}
                id={b.assetId}
                alt={local(b, "alt", locale) || title}
              />
            ) : b.type === "list" ? (
              <ul>
                {text
                  .split("\n")
                  .filter(Boolean)
                  .map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
              </ul>
            ) : b.type === "content" ? (
              <Editorial
                m={bound}
                data={obj(bound.definition)}
                locale={locale}
                depth={depth + 1}
              />
            ) : text ? (
              <p>{text}</p>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
export async function action(
  key: string,
  locale: Locale,
  releaseId: string,
  operation: string,
  input: Row,
  signal?: AbortSignal,
) {
  const r = await fetch(
    "/api/kidflix/experience/" + encodeURIComponent(key) + "/actions",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale, releaseId, operation, ...input }),
      signal,
    },
  );
  const v = await r.json();
  if (!r.ok) throw Error(v.error || "ACTION_UNAVAILABLE");
  return v;
}
