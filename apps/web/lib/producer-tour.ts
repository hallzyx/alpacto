import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";

/** Stable anchors for producer UI — reuse in V2 (Ayni → highlight). */
export const PRODUCER_TOUR_ANCHORS = {
  welcome: "producer-welcome",
  navPanel: "producer-nav-panel",
  navLots: "producer-nav-lots",
  navGuide: "producer-nav-guide",
  kpis: "producer-kpis",
  lots: "producer-lots",
  sessionKey: "producer-session-key",
  guideLink: "producer-guide-link",
  ayni: "ayni-fab",
} as const;

export type ProducerTourAnchor = (typeof PRODUCER_TOUR_ANCHORS)[keyof typeof PRODUCER_TOUR_ANCHORS];

/** v2: only count steps whose anchors exist (no 6→8 jump); reset false completes from v1 race. */
const STORAGE_PREFIX = "alpacto:producer-onboarding-tour:v2:";

export function producerTourStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

export function hasCompletedProducerOnboardingTour(userId: string): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(producerTourStorageKey(userId)) === "1";
  } catch {
    return true;
  }
}

export function markProducerOnboardingTourCompleted(userId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(producerTourStorageKey(userId), "1");
  } catch {
    /* private mode / quota */
  }
}

export function resetProducerOnboardingTour(userId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(producerTourStorageKey(userId));
  } catch {
    /* ignore */
  }
}

function selector(anchor: ProducerTourAnchor): string {
  return `[data-tour="${anchor}"]`;
}

function onboardingSteps(): DriveStep[] {
  const a = PRODUCER_TOUR_ANCHORS;
  return [
    {
      element: selector(a.welcome),
      popover: {
        title: "Bienvenido a Alpacto",
        description:
          "Este es tu panel de productor. En un minuto te mostramos dónde ver lotes, la guía y cómo pedir ayuda a Ayni.",
        side: "bottom",
        align: "start",
      },
    },
    {
      element: selector(a.navPanel),
      popover: {
        title: "Panel",
        description: "Vuelve aquí para ver el resumen: cuántos lotes tienes, kilos y estimado en soles.",
        side: "right",
        align: "start",
      },
    },
    {
      element: selector(a.navLots),
      popover: {
        title: "Mis lotes",
        description: "Aquí está el detalle de cada lote: inspección, veredicto de Ayni, re-pesaje y liquidación.",
        side: "right",
        align: "start",
      },
    },
    {
      element: selector(a.navGuide),
      popover: {
        title: "Guía",
        description: "Un recorrido escrito del flujo (de la fibra al pago) si prefieres leer paso a paso.",
        side: "right",
        align: "start",
      },
    },
    {
      element: selector(a.kpis),
      popover: {
        title: "Tus números",
        description: "Resumen rápido de lotes activos, liquidados, kilos e estimado neto.",
        side: "bottom",
        align: "center",
      },
    },
    {
      element: selector(a.lots),
      popover: {
        title: "Lista de lotes",
        description: "Cuando la asociación registre tu fibra, aparecerá aquí. Entra a un lote para seguir su estado.",
        side: "top",
        align: "center",
      },
    },
    {
      element: selector(a.sessionKey),
      popover: {
        title: "Tu firma (Google)",
        description:
          "Si entras con Google, configura la firma una vez para que Alpacto pueda confirmar liquidaciones o re-pesajes cuando tú lo pidas.",
        side: "bottom",
        align: "start",
      },
    },
    {
      element: selector(a.ayni),
      popover: {
        title: "Ayni",
        description: "Tu asistente en la esquina. Pregúntale en español qué sigue con un lote o cómo funciona el pago.",
        side: "left",
        align: "end",
      },
    },
  ];
}

/** Drop steps whose targets are not in the DOM so progress stays contiguous (e.g. no firma → 6 then Ayni as 7). */
function resolvePresentSteps(steps: DriveStep[]): DriveStep[] {
  return steps.filter(step => {
    if (!step.element) return true;
    if (typeof step.element === "string") {
      return Boolean(document.querySelector(step.element));
    }
    if (typeof step.element === "function") {
      try {
        return Boolean(step.element());
      } catch {
        return false;
      }
    }
    return Boolean(step.element);
  });
}

export type StartProducerTourOptions = {
  userId: string;
  /** Ignore localStorage and run again (replay). */
  force?: boolean;
  onDestroyed?: () => void;
};

/**
 * One-time producer dashboard walkthrough (V1).
 * Returns false if skipped (already completed / SSR / no anchors).
 */
export function startProducerOnboardingTour(opts: StartProducerTourOptions): boolean {
  if (typeof window === "undefined") return false;
  if (!opts.force && hasCompletedProducerOnboardingTour(opts.userId)) return false;

  const steps = resolvePresentSteps(onboardingSteps());
  if (!steps.length) return false;

  let finished = false;
  const complete = () => {
    if (finished) return;
    finished = true;
    markProducerOnboardingTourCompleted(opts.userId);
    opts.onDestroyed?.();
  };

  const tour = driver({
    steps,
    animate: true,
    smoothScroll: true,
    allowClose: true,
    overlayOpacity: 0.55,
    stagePadding: 8,
    stageRadius: 12,
    popoverClass: "alpacto-tour-popover",
    showProgress: true,
    progressText: "{{current}} / {{total}}",
    nextBtnText: "Siguiente",
    prevBtnText: "Atrás",
    doneBtnText: "Listo",
    // Steps already filtered; keep false so we don't silently renumber mid-tour.
    skipMissingElement: false,
    onDestroyed: () => {
      complete();
    },
  });

  tour.drive();
  return true;
}

/**
 * Spotlight a single UI anchor (Ayni V2 + manual helpers).
 * `target` is a data-tour id from role highlight catalogs.
 */
export function highlightTourTarget(target: string, popover: { title: string; description: string }): boolean {
  if (typeof window === "undefined") return false;
  const el = document.querySelector(`[data-tour="${target.replace(/["\\]/g, "")}"]`);
  if (!el) return false;

  const tour = driver({
    animate: true,
    allowClose: true,
    overlayOpacity: 0.55,
    stagePadding: 8,
    stageRadius: 12,
    popoverClass: "alpacto-tour-popover",
    showButtons: ["close"],
    doneBtnText: "Entendido",
  });
  tour.highlight({
    element: el,
    popover: {
      title: popover.title,
      description: popover.description,
      side: "left",
      align: "start",
    },
  });
  return true;
}

/** @deprecated Prefer highlightTourTarget */
export const highlightProducerTourTarget = highlightTourTarget;

export type AyniUiHighlightAction = {
  type: "highlight";
  target: string;
  title: string;
  description: string;
  href: string | null;
};

/** @deprecated Prefer AyniUiHighlightAction */
export type ProducerUiHighlightAction = AyniUiHighlightAction;

function sleep(ms: number) {
  return new Promise<void>(resolve => window.setTimeout(resolve, ms));
}

function needsHighlightNavigation(pathname: string, href: string | null): boolean {
  if (!href) return false;
  if (href === "/producer" || href === "/association" || href === "/buyer") {
    return pathname !== href;
  }
  return pathname !== href && !pathname.startsWith(`${href}/`);
}

/** After navigating from a nav target, prefer the page-level anchor when present. */
const HIGHLIGHT_FALLBACKS: Record<string, string[]> = {
  "producer-nav-lots": ["producer-lots-page", "producer-nav-lots"],
  "association-nav-campaigns": ["association-campaigns-page", "association-nav-campaigns"],
  "association-nav-register": ["association-register-page", "association-nav-register"],
  "association-nav-disputes": ["association-disputes-page", "association-nav-disputes"],
  "buyer-nav-pricing": ["buyer-pricing-page", "buyer-nav-pricing"],
  "buyer-nav-campaigns": ["buyer-campaigns-page", "buyer-nav-campaigns"],
  "buyer-nav-orders": ["buyer-orders-page", "buyer-nav-orders"],
};

/**
 * Close-friendly helper: navigate if needed, wait for the anchor, then spotlight.
 */
export async function applyAyniUiHighlightAction(
  action: AyniUiHighlightAction,
  opts: { pathname: string; navigate: (href: string) => void },
): Promise<boolean> {
  if (needsHighlightNavigation(opts.pathname, action.href) && action.href) {
    opts.navigate(action.href);
    await sleep(700);
  }

  const candidates = HIGHLIGHT_FALLBACKS[action.target] ?? [action.target];

  for (let i = 0; i < 20; i++) {
    for (const target of candidates) {
      if (
        highlightTourTarget(target, {
          title: action.title,
          description: action.description,
        })
      ) {
        return true;
      }
    }
    await sleep(150);
  }
  return false;
}

/** @deprecated Prefer applyAyniUiHighlightAction */
export const applyProducerUiHighlightAction = applyAyniUiHighlightAction;
