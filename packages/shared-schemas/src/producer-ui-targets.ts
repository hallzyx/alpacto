/**
 * Producer panel highlight targets (Driver.js data-tour ids).
 * Shared by Ayni chat (API tool) and the web client (spotlight).
 */
export const PRODUCER_UI_HIGHLIGHT_TARGETS = {
  "producer-welcome": {
    label: "Encabezado del panel",
    title: "Tu panel",
    description: "Aquí empieza el resumen de productor: lotes, kilos y estimado.",
    href: "/producer",
  },
  "producer-nav-panel": {
    label: "Menú Panel",
    title: "Panel",
    description: "En el menú izquierdo: vuelve al resumen cuando quieras.",
    href: "/producer",
  },
  "producer-nav-lots": {
    label: "Menú Mis lotes",
    title: "Mis lotes",
    description: "En el menú izquierdo: entra aquí para ver y abrir cada lote.",
    href: "/producer/lots",
  },
  "producer-lots-page": {
    label: "Página Mis lotes",
    title: "Mis lotes",
    description: "Esta es la pantalla de tus lotes: elige campaña y orden, o abre un lote.",
    href: "/producer/lots",
  },
  "producer-nav-guide": {
    label: "Menú Guía",
    title: "Guía",
    description: "En el menú izquierdo: el recorrido escrito del flujo de fibra a pago.",
    href: "/producer/guide",
  },
  "producer-kpis": {
    label: "Números del panel",
    title: "Tus números",
    description: "Tarjetas con total de lotes, liquidados, kilos y estimado en soles.",
    href: "/producer",
  },
  "producer-lots": {
    label: "Lista de lotes (panel)",
    title: "Lista de lotes",
    description: "En el panel: la tabla o el aviso cuando aún no hay lotes registrados.",
    href: "/producer",
  },
  "producer-session-key": {
    label: "Configurar firma",
    title: "Tu firma",
    description:
      "Banner para autorizar liquidaciones y re-pesajes si entraste con Google. Solo aparece si hace falta.",
    href: "/producer",
  },
  "producer-guide-link": {
    label: "Enlace a la guía",
    title: "Guía rápida",
    description: "Botón del panel para abrir la guía cuando tengas dudas.",
    href: "/producer",
  },
  "ayni-fab": {
    label: "Chat Ayni",
    title: "Ayni",
    description: "El ícono de la llama en la esquina: ábrelo para preguntarme otra vez.",
    href: null,
  },
} as const;

export type ProducerUiHighlightTargetId = keyof typeof PRODUCER_UI_HIGHLIGHT_TARGETS;

export const PRODUCER_UI_HIGHLIGHT_TARGET_IDS = Object.keys(
  PRODUCER_UI_HIGHLIGHT_TARGETS,
) as ProducerUiHighlightTargetId[];

export function isProducerUiHighlightTargetId(value: string): value is ProducerUiHighlightTargetId {
  return value in PRODUCER_UI_HIGHLIGHT_TARGETS;
}
