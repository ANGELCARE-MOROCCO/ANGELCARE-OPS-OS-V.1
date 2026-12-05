"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import {
  Globe2,
  Play,
  Square,
  MousePointer2,
  ScanLine,
  ArrowDown,
  ArrowUp,
  CornerDownLeft,
  Hand,
  Navigation,
  Maximize2,
} from "lucide-react";
import { record, type Data, type Recipe } from "../../supply/robot/contracts";
import { command, browserCommand, text, copy, entries } from "./api";
import { css, Notice, Status, Busy } from "./shared";
type Frame = {
  id: string;
  sequence: number;
  epoch: number;
  url: string;
  image: string;
  viewport: { width: number; height: number };
  manual: boolean;
  events: Data[];
  state: string;
};
export function BrowserViewport({
  locale,
  sourceId,
  profileId,
  recipeId,
  initialUrl = "",
  initialSession,
  missionSession = false,
  canEdit,
  onMark,
  onRecording,
  onSession,
  recipe,
  variables = {},
}: {
  locale: string;
  sourceId?: string;
  profileId?: string;
  recipeId?: string;
  initialUrl?: string;
  initialSession?: string;
  missionSession?: boolean;
  canEdit: boolean;
  onMark?: (info: Data) => void;
  onRecording?: (events: Data[]) => void;
  onSession?: (id: string) => void;
  recipe?: Recipe;
  variables?: Data;
}) {
  const [session, setSession] = useState(initialSession || ""),
    [url, setUrl] = useState(initialUrl),
    [frame, setFrame] = useState<Frame | null>(null),
    [mode, setMode] = useState<"browse" | "mark">("browse"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(),
    [connected, setConnected] = useState(false),
    [selected, setSelected] = useState<Data | null>(null),
    [input, setInput] = useState(""),
    [secret, setSecret] = useState(false),
    [hints,setHints]=useState<Data|null>(null);
  const canvas = useRef<HTMLDivElement>(null),
    live = useRef<Frame | null>(null),
    eventsKey = useRef(""),
    recording = useRef(onRecording),
    sessionRef = useRef(session);
  recording.current = onRecording;
  sessionRef.current = session;
  useEffect(() => {
    setUrl(initialUrl);
  }, [initialUrl]);
  useEffect(() => {
    if (initialSession) {
      setSession(initialSession);
    }
  }, [initialSession]);
  useEffect(() => {
    if (!session) return;
    let current = true;
    const events = new EventSource(
      "/api/jobkix/supply/robot/browser/" +
        encodeURIComponent(session) +
        "?stream=1",
    );
    events.onopen = () => {
      if (current) {
        setConnected(true);
        setError(undefined);
      }
    };
    events.onmessage = (e) => {
      try {
        const value = JSON.parse(e.data) as Frame;
        if (!current || value.id !== session) return;
        live.current = value;
        setFrame(value);
        setConnected(true);
        const key = JSON.stringify(value.events || []);
        if (key !== eventsKey.current) {
          eventsKey.current = key;
          recording.current?.(value.events || []);
        }
      } catch {
        setError(new Error("Invalid browser frame"));
      }
    };
    events.onerror = () => {
      if (current) setConnected(false);
    };
    return () => {
      current = false;
      events.close();
    };
  }, [session]);
  async function open() {
    if (!sourceId || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const r = await command({
        action: "session.open",
        sourceId,
        profileId: profileId || null,
        recipeId: recipeId || null,
        url,
      });
      const id = text(r.id);
      setSession(id);
      onSession?.(id);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  const control = useCallback(async (body: Data) => {
    if (!sessionRef.current) throw Error("Open a browser first");
    return browserCommand(sessionRef.current, {
      ...body,
      epoch: live.current?.epoch,
      key: crypto.randomUUID(),
    });
  }, []);
  async function perform(body: Data) {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const result=await control(body);
      if(body.action==="scan_page")setHints(record(result.nativeHints));
      else setHints(null);
      if (body.action === "fill") setInput("");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  async function point(e: React.MouseEvent<HTMLImageElement>) {
    const image = e.currentTarget,
      r = image.getBoundingClientRect(),
      f = live.current;
    if (!f || busy || !canEdit) return;
    const x = ((e.clientX - r.left) * f.viewport.width) / r.width,
      y = ((e.clientY - r.top) * f.viewport.height) / r.height;
    setBusy(true);
    setError(undefined);
    try {
      const info = await control({
        action: mode === "mark" ? "mark" : "click",
        x,
        y,
      });
      setSelected(info);
      setInput(
        info.tag === "select"
          ? text(entries(info.options).find((v) => v.selected === true)?.value)
          : "",
      );
      setSecret(info.secret === true);
      if (mode === "mark") onMark?.(info);
    } catch (error) {
      setError(error);
    } finally {
      setBusy(false);
    }
  }
  async function close() {
    setBusy(true);
    setError(undefined);
    try {
      await command({ action: "session.close", id: session });
      setSession("");
      setFrame(null);
      live.current = null;
      setConnected(false);
      onSession?.("");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={css.browser} ref={canvas}>
      <div className={css.browserBar}>
        <Globe2 size={14} />
        <input
          aria-label={copy(
            locale,
            "Browser URL",
            "Adresse du navigateur",
            "رابط المتصفح",
          )}
          value={url}
          dir="ltr"
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter")
              void (session ? perform({ action: "open_url", url }) : open());
          }}
        />
        <button
          className={css.iconButton}
          aria-label="Navigate"
          disabled={!canEdit || busy || (!sourceId && !session)}
          onClick={() =>
            void (session ? perform({ action: "open_url", url }) : open())
          }
        >
          <Navigation size={14} />
        </button>
        {session ? (
          <>
            <button
              className={css.iconButton}
              disabled={!canEdit || busy}
              aria-label={
                frame?.manual
                  ? copy(
                      locale,
                      "Resume recipe",
                      "Reprendre la recette",
                      "استئناف الوصفة",
                    )
                  : copy(
                      locale,
                      "Take control",
                      "Prendre la main",
                      "التحكم اليدوي",
                    )
              }
              title={
                frame?.manual
                  ? copy(
                      locale,
                      "Resume recipe",
                      "Reprendre la recette",
                      "استئناف الوصفة",
                    )
                  : copy(
                      locale,
                      "Take control",
                      "Prendre la main",
                      "التحكم اليدوي",
                    )
              }
              onClick={() =>
                void perform({ action: frame?.manual ? "resume" : "takeover" })
              }
            >
              <Hand size={14} />
            </button>
            <button
              className={css.iconButton}
              disabled={!canEdit || busy}
              aria-label="Close browser"
              hidden={missionSession}
              onClick={() => void close()}
            >
              <Square size={13} />
            </button>
          </>
        ) : null}
        <button
          className={css.iconButton}
          aria-label="Fullscreen browser"
          onClick={() => void canvas.current?.requestFullscreen?.()}
        >
          <Maximize2 size={14} />
        </button>
      </div>
      {session ? (
        <div className={css.browserBar}>
          <button
            className={css.mini}
            aria-pressed={mode === "browse"}
            onClick={() => setMode("browse")}
          >
            <MousePointer2 size={12} />
            {copy(locale, "Navigate", "Naviguer", "تصفّح")}
          </button>
          <button
            className={css.mini}
            aria-pressed={mode === "mark"}
            onClick={() => setMode("mark")}
          >
            <ScanLine size={12} />
            {copy(
              locale,
              "Mark an element",
              "Repérer un élément",
              "تحديد عنصر",
            )}
          </button>
          <button className={css.mini} disabled={busy||!canEdit} onClick={()=>void perform({action:"scan_page"})}>
            <ScanLine size={12}/>{copy(locale,"Discover fields","Détecter les champs","اكتشاف الحقول")}
          </button>
          <button
            className={css.iconButton}
            disabled={busy || !canEdit}
            aria-label="Scroll down"
            onClick={() => void perform({ action: "scroll", distance: 650 })}
          >
            <ArrowDown size={13} />
          </button>
          <button
            className={css.iconButton}
            disabled={busy || !canEdit}
            aria-label="Scroll up"
            onClick={() => void perform({ action: "scroll", distance: -650 })}
          >
            <ArrowUp size={13} />
          </button>
          {recipe ? (
            <button
              className={css.mini}
              disabled={busy || !canEdit}
              onClick={() =>
                void perform({
                  action: "replay",
                  definition: recipe,
                  variables,
                })
              }
            >
              <Play size={12} />
              {copy(
                locale,
                "Replay recipe",
                "Rejouer la recette",
                "إعادة تشغيل الوصفة",
              )}
            </button>
          ) : null}
          <span className={css.pill}>
            {mode === "mark"
              ? copy(
                  locale,
                  "Click to inspect, without navigating",
                  "Cliquer pour inspecter sans naviguer",
                  "انقر للفحص دون انتقال",
                )
              : copy(
                  locale,
                  "Clicks interact with the real page",
                  "Les clics agissent sur la page réelle",
                  "النقر يتفاعل مع الصفحة الفعلية",
                )}
          </span>
        </div>
      ) : null}
      {session&&hints?<div className={css.browserBar} role="status"><span>{copy(locale,"Observed job links","Liens d’offres observés","روابط الوظائف المرصودة")}: {Number(hints.jobLinkCount||0)} · {copy(locale,"Next page","Page suivante","الصفحة التالية")}: {hints.nextObserved===true?"✓":"—"} · {copy(locale,"Fields","Champs","الحقول")}: {Array.isArray(hints.observedFields)?hints.observedFields.join(", "):"—"}</span></div>:null}
      {error ? (
        <div style={{ padding: "10px 10px 0" }}>
          <Notice error={error} />
        </div>
      ) : null}
      <div className={css.browserCanvas}>
        {frame ? (
          <img
            draggable={false}
            alt={copy(
              locale,
              "Live Dell browser",
              "Navigateur Dell en direct",
              "متصفح Dell المباشر",
            )}
            src={"data:image/jpeg;base64," + frame.image}
            onClick={(e) => void point(e)}
          />
        ) : (
          <div className={css.browserBlank}>
            <Globe2 size={36} />
            <strong>
              {copy(
                locale,
                "Your live collection browser",
                "Votre navigateur de collecte en direct",
                "متصفح الجمع المباشر",
              )}
            </strong>
            <p>
              {copy(
                locale,
                "Choose an approved source, open the page, then demonstrate the journey or inspect elements.",
                "Choisissez une source autorisée, ouvrez la page, puis montrez le parcours ou inspectez ses éléments.",
                "اختر مصدراً معتمداً وافتح الصفحة، ثم اعرض المسار أو افحص العناصر.",
              )}
            </p>
            <button
              className={css.primary}
              disabled={!sourceId || busy || !canEdit}
              onClick={() => void open()}
            >
              <Play size={14} />
              {copy(
                locale,
                "Open browser",
                "Ouvrir le navigateur",
                "فتح المتصفح",
              )}
            </button>
          </div>
        )}
      </div>
      {selected && mode === "browse" ? (
        <div className={css.browserFill}>
          <span className={css.muted}>{text(selected.tag)}</span>
          {["input", "textarea", "select"].includes(text(selected.tag)) ? (
            <>
              {selected.tag === "select" ? (
                <select
                  aria-label={copy(
                    locale,
                    "Observed browser options",
                    "Options du navigateur observées",
                    "خيارات المتصفح المرصودة",
                  )}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                >
                  {entries(selected.options).map((o) => (
                    <option key={text(o.value)} value={text(o.value)}>
                      {text(o.label)}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={secret ? "password" : "text"}
                  aria-label={copy(
                    locale,
                    "Value for selected browser field",
                    "Valeur du champ sélectionné",
                    "قيمة الحقل المحدد",
                  )}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
              )}
              <button
                className={css.mini}
                disabled={busy || !canEdit}
                onClick={() =>
                  void perform({
                    action:
                      selected.tag === "select" ? "select_option" : "fill",
                    target: record(selected.target),
                    value: input,
                  })
                }
              >
                {copy(
                  locale,
                  selected.tag === "select" ? "Choose" : "Fill",
                  selected.tag === "select" ? "Choisir" : "Saisir",
                  selected.tag === "select" ? "اختيار" : "إدخال",
                )}
              </button>
            </>
          ) : null}
          <button
            className={css.mini}
            disabled={busy || !canEdit}
            onClick={() =>
              void perform({ action: "hover", target: record(selected.target) })
            }
          >
            {copy(locale, "Hover", "Survoler", "تمرير المؤشر")}
          </button>
          <button
            className={css.iconButton}
            aria-label="Press Enter"
            disabled={busy || !canEdit}
            onClick={() =>
              void perform({ action: "press_key", value: "Enter" })
            }
          >
            <CornerDownLeft size={13} />
          </button>
        </div>
      ) : null}
      <div className={css.browserFooter}>
        <Status
          value={session ? (connected ? "active" : "reconnecting") : "closed"}
        />
        {frame ? (
          <>
            <span>
              {frame.viewport.width} × {frame.viewport.height}
            </span>
            <span>
              {frame.manual
                ? copy(locale, "Manual control", "Contrôle manuel", "تحكم يدوي")
                : copy(
                    locale,
                    "Recipe running",
                    "Recette en cours",
                    "الوصفة قيد التشغيل",
                  )}
            </span>
            <bdi>{frame.url}</bdi>
          </>
        ) : null}
        {busy ? (
          <Busy label={copy(locale, "Working", "En cours", "جارٍ التنفيذ")} />
        ) : null}
      </div>
    </div>
  );
}
