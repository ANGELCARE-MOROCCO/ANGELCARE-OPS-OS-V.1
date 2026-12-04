"use client";
import {
  useEffect,
  useRef,
  useId,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { X, AlertCircle, LoaderCircle, CheckCircle2 } from "lucide-react";
import { ApiError, text, copy } from "./api";
import css from "./robot.module.css";
export { css };
export function Notice({
  error,
  success,
}: {
  error?: unknown;
  success?: string;
}) {
  return error ? (
    <div role="alert" className={css.error}>
      <AlertCircle size={16} />
      <div>
        <strong>
          {error instanceof ApiError ? error.code : "Operation failed"}
        </strong>
        <span>{error instanceof Error ? error.message : text(error)}</span>
        {error instanceof ApiError && error.issues.length ? (
          <ul>
            {error.issues.map((v, i) => (
              <li key={i}>
                {v.row ? `Row ${v.row} · ` : ""}
                {text(v.id)} {text(v.message || v.code)}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  ) : success ? (
    <div role="status" className={css.success}>
      <CheckCircle2 size={16} />
      {success}
    </div>
  ) : null;
}
export function Status({ value }: { value: unknown }) {
  const v = text(value) || "draft";
  const tone = [
    "completed",
    "active",
    "approved",
    "published",
    "verified",
  ].includes(v)
    ? "good"
    : ["failed", "blocked", "rejected"].includes(v)
      ? "bad"
      : ["running", "opening", "queued", "pausing"].includes(v)
        ? "live"
        : "quiet";
  return (
    <span className={`${css.status} ${css[tone]}`}>
      <i />
      {v.replaceAll("_", " ")}
    </span>
  );
}
export function Busy({ label = "Loading" }: { label?: string }) {
  return (
    <span className={css.busy} role="status">
      <LoaderCircle size={16} className={css.spin} />
      {label}
    </span>
  );
}
export function Modal({
  title,
  subtitle,
  onClose,
  children,
  wide = false,
  className = "",
  footer,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  className?: string;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    previous = useRef<Element | null>(null);
  useEffect(() => {
    previous.current = document.activeElement;
    const node = ref.current;
    if (node && !node.open) node.showModal();
    return () => {
      node?.close();
      (previous.current as HTMLElement | null)?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`${css.dialog} ${wide ? css.wide : ""} ${className}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <header className={css.dialogHeader}>
        <div>
          <span className={css.eyebrow}>JOBKIX · SUPPLY OPERATIONS</span>
          <h2>{title}</h2>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        <button
          className={css.iconButton}
          onClick={onClose}
          aria-label="Close workspace"
        >
          <X size={19} />
        </button>
      </header>
      <div className={css.dialogBody}>{children}</div>
      {footer ? <footer className={css.footer}>{footer}</footer> : null}
    </dialog>
  );
}
export function Field({
  label,
  hint,
  children,
  span = false,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  span?: boolean;
}) {
  const generated = useId(),
    input =
      isValidElement(children) &&
      typeof children.type === "string" &&
      ["input", "select", "textarea"].includes(children.type)
        ? (children as ReactElement<{
            id?: string;
            "aria-label"?: string;
            "aria-labelledby"?: string;
          }>)
        : null;
  const id = input?.props.id || generated;
  return (
    <label
      htmlFor={input ? id : undefined}
      className={`${css.field} ${span ? css.span : ""}`}
    >
      <span id={generated + "-label"}>{label}</span>
      {input
        ? cloneElement(input, {
            id,
            ...(!input.props["aria-label"] && !input.props["aria-labelledby"]
              ? { "aria-labelledby": generated + "-label" }
              : {}),
          })
        : children}
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}
export function Empty({
  locale,
  children,
}: {
  locale: string;
  children?: ReactNode;
}) {
  return (
    <div className={css.empty}>
      <span className={css.emptyIcon}>↗</span>
      <strong>
        {copy(
          locale,
          "Your next operation starts here",
          "Votre prochaine opération commence ici",
          "ابدأ عمليتك التالية من هنا",
        )}
      </strong>
      <p>
        {children ||
          copy(
            locale,
            "Create a source and a recipe, then launch a verified mission.",
            "Créez une source et une recette, puis lancez une mission vérifiée.",
            "أنشئ مصدراً ووصفة، ثم شغّل مهمة تم التحقق منها.",
          )}
      </p>
    </div>
  );
}
