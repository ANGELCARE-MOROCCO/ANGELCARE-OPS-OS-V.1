"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { careOrbitLocation } from "@/angelcare-marketplace/navigation-care-orbit/client-controller";
import {
  cohortOpen,
  formatPrice,
  readable,
  validChoices,
  visible,
  type AcademyView,
} from "./model";
import { t } from "./copy";
import {marketPriceLabel,useMarketCurrency} from "../one-world-currency/Runtime";
import { academyRequest } from "./transport";
import { AcademyAdvice } from "./AcademyAdvice";
import { CourseDetailBody } from "./approved-detail/CourseDetailBody";
import {
  readSelection,
  saveSelection,
  selectionHref,
} from "../atomic-offer-experience/selection";
import { nativeDetailPath } from "../atomic-dossier/contract";
import { ui } from "../atomic-dossier/CommerceDesign";
import type { DiscoverySelection } from "../offer-discovery/model";
export function AcademyCommerceExperience({
  view,
  previewOnly = false,
  previewDiscovery,
}: {
  view: AcademyView;
  previewOnly?: boolean;
  previewDiscovery?: DiscoverySelection;
}) {
  const l = view.locale,
    prefix = "academy-" + useId().replaceAll(":", ""),
    enrolment = useRef<HTMLElement>(null),
    action = useRef<HTMLButtonElement>(null),
    saveLock = useRef(false),
    revision = useRef(0),
    admission = view.schemaKey === "preschool-admission";
  const [selection, setSelection] = useState<Record<string, unknown>>({}),
    [stage, setStage] = useState(1),
    [error, setError] = useState(""),
    [advice, setAdvice] = useState(false),
    [saved, setSaved] = useState(false),
    [saveBusy, setSaveBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [query, setQuery] = useState(""),
    [footer, setFooter] = useState(false),
    [, clock] = useState(0);
  const configs = view.sections.filter(
      (config) => !config.hidden && visible(view, config.role),
    ),
    roles = new Set(configs.map((config) => config.role)),
    price = marketPriceLabel(view,useMarketCurrency(),formatPrice),
    signature = view.choices
      .map((choice) => choice.key + ":" + choice.values.join("|"))
      .join(";"),
    cohort = view.cohorts.find((row) => row.id === selection.cohortId),
    goals = Array.isArray(selection.selectedGoals)
      ? selection.selectedGoals.filter(
          (goal): goal is string =>
            typeof goal === "string" && view.outcomes.includes(goal),
        )
      : [],
    allowed = new Set([
      ...view.choices.map((choice) => choice.key),
      "cohortId",
      "learnerType",
      "organizationName",
      "learningGoal",
      "selectedGoals",
    ]);
  useEffect(() => {
    const defaults: Record<string, unknown> = {
        learnerType:
          view.schemaKey === "institutional-training"
            ? "organization"
            : "individual",
        ...Object.fromEntries(
          view.choices
            .filter((choice) => choice.values.length === 1)
            .map((choice) => [choice.key, choice.values[0]]),
        ),
      },
      next = {
        ...defaults,
        ...(previewOnly ? {} : readSelection(view.slug, l, allowed)),
      };
    for (const choice of view.choices)
      if (next[choice.key] && !choice.values.includes(String(next[choice.key])))
        delete next[choice.key];
    if (
      next.cohortId &&
      !view.cohorts.some((row) => row.id === next.cohortId && cohortOpen(row))
    )
      delete next.cohortId;
    if (Array.isArray(next.selectedGoals))
      next.selectedGoals = (next.selectedGoals as unknown[]).filter(
        (goal) => typeof goal === "string" && view.outcomes.includes(goal),
      );
    if (!["individual", "organization"].includes(String(next.learnerType)))
      next.learnerType = defaults.learnerType;
    setSelection(next);
    setStage(1);
    setError("");
    setSaved(false);
    setNotice("");
    setQuery("");
    setAdvice(false);
  }, [view.id, l, signature, previewOnly]);
  useEffect(() => {
    if (!view.cohorts.length) return;
    const interval = window.setInterval(
      () => clock((value) => value + 1),
      30000,
    );
    return () => window.clearInterval(interval);
  }, [view.id, view.cohorts.length]);
  useEffect(() => {
    if (previewOnly) return;
    const controller = new AbortController(),
      at = revision.current;
    academyRequest<
      Array<{ catalog_item_id?: string; selection_type?: string }>
    >("/api/angelcare-marketplace/homepage/engagement", {
      signal: controller.signal,
    })
      .then((rows) => {
        if (
          !controller.signal.aborted &&
          at === revision.current &&
          Array.isArray(rows)
        )
          setSaved(
            rows.some(
              (row) =>
                row.catalog_item_id === view.id &&
                row.selection_type === "saved",
            ),
          );
      })
      .catch(() => {});
    return () => controller.abort();
  }, [view.id, previewOnly]);
  useEffect(() => {
    const target =
      document.querySelector("footer[data-marketplace]") ||
      document.querySelector("footer");
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) =>
      setFooter(entries.some((entry) => entry.isIntersecting)),
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [view.id]);
  function change(key: string, value: unknown) {
    const next = { ...selection, [key]: value };
    setSelection(next);
    setStage(1);
    setError("");
    if (!previewOnly) saveSelection(view.slug, l, next);
  }
  function goal(value: string) {
    change(
      "selectedGoals",
      goals.includes(value)
        ? goals.filter((goal) => goal !== value)
        : [...goals, value],
    );
  }
  function jump() {
    enrolment.current?.scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
        ? "auto"
        : "smooth",
    });
    action.current?.focus({ preventScroll: true });
  }
  function intent() {
    const result = Object.fromEntries(
      Object.entries(selection).filter(([key]) => key !== "selectedGoals"),
    );
    result.learningGoal = [...goals, String(selection.learningGoal || "")]
      .filter(Boolean)
      .join("\n")
      .slice(0, 1000);
    return result;
  }
  function go() {
    if (!view.canEnroll) return;
    if (!validChoices(view, selection)) {
      setError(ui[l].required);
      action.current?.focus();
      return;
    }
    if (selection.cohortId && (!cohort || !cohortOpen(cohort))) {
      setError(t(l, "closed"));
      action.current?.focus();
      return;
    }
    if (previewOnly) {
      setError(ui[l].preview);
      return;
    }
    saveSelection(view.slug, l, selection);
    careOrbitLocation.assign(
      selectionHref(
        nativeDetailPath(view.schemaKey, l, view.slug, "academy"),
        intent(),
      ),
    );
  }
  async function save() {
    if (saveLock.current || previewOnly) return;
    saveLock.current = true;
    revision.current++;
    setSaveBusy(true);
    setNotice("");
    try {
      const receipt = await academyRequest<{ recorded: boolean }>(
        "/api/angelcare-marketplace/homepage/engagement",
        {
          method: "POST",
          body: JSON.stringify({
            event_name: saved ? "academy.unsaved" : "academy.saved",
            locale: l,
            catalog_item_id: view.id,
            selection_type: "saved",
            active: !saved,
            route: location.pathname,
            event_data: { itemSlug: view.slug },
          }),
        },
      );
      if (receipt.recorded !== true) throw Error("NO_RECEIPT");
      setSaved(!saved);
    } catch {
      setNotice(ui[l].error);
    } finally {
      saveLock.current = false;
      setSaveBusy(false);
    }
  }
  async function share() {
    try {
      if (navigator.share)
        await navigator.share({ title: view.name, url: location.href });
      else {
        await navigator.clipboard.writeText(location.href);
        setNotice(ui[l].copied);
      }
    } catch (e) {
      if (e instanceof Error && e.name !== "AbortError") setNotice(ui[l].error);
    }
  }
  const date = (value: string | null) =>
      value && Number.isFinite(Date.parse(value))
        ? new Intl.DateTimeFormat(l, {
            dateStyle: "medium",
            timeZone: "UTC",
          }).format(new Date(value))
        : "",
    labels: Record<string, string> = {
      cohortId: t(l, "sessions"),
      learnerType: { fr: "Participation", en: "Participation", ar: "المشاركة" }[
        l
      ],
      organizationName: {
        fr: "Organisation",
        en: "Organisation",
        ar: "المؤسسة",
      }[l],
      learningGoal: t(l, "goal"),
      selectedGoals: t(l, "objectives"),
    },
    selected = Object.entries(selection)
      .filter(
        ([key, value]) =>
          key !== "learnerType" &&
          value !== undefined &&
          value !== null &&
          value !== "" &&
          (!Array.isArray(value) || value.length),
      )
      .map(([key, value]) => ({
        key,
        label:
          view.choices.find((choice) => choice.key === key)?.label ||
          labels[key] ||
          key,
        value:
          key === "cohortId"
            ? cohort?.name || ""
            : Array.isArray(value)
              ? value.join(" · ")
              : readable(value, l),
      })),
    brief = [...selected.map((row) => row.label + ": " + row.value)]
      .join("\n")
      .slice(0, 2500);
  return (
    <>
      <CourseDetailBody
        view={view}
        prefix={prefix}
        price={price}
        configs={configs}
        roles={roles}
        selection={selection}
        stage={stage}
        goals={goals}
        selected={selected}
        cohort={cohort}
        enrolment={enrolment}
        action={action}
        change={change}
        goal={goal}
        go={go}
        jump={jump}
        onAdvice={() => setAdvice(true)}
        onSave={() => void save()}
        onShare={() => void share()}
        setStage={setStage}
        saved={saved}
        saveBusy={saveBusy}
        previewOnly={previewOnly}
        error={error}
        notice={notice}
        footer={footer}
        previewDiscovery={previewDiscovery}
      />
      {advice ? (
        <AcademyAdvice
          view={view}
          brief={brief}
          previewOnly={previewOnly}
          onClose={() => setAdvice(false)}
        />
      ) : null}
    </>
  );
}
