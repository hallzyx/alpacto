/**
 * Association panel highlight targets (Driver.js data-tour ids).
 * Shared by Ayni chat (API tool) and the web client (spotlight).
 */
export const ASSOCIATION_UI_HIGHLIGHT_TARGETS = {
  "association-welcome": {
    label: "Encabezado del panel",
    title: "Tu panel",
    description: "Resumen de la asociación: campañas, órdenes y lotes.",
    href: "/association",
  },
  "association-nav-panel": {
    label: "Menú Panel",
    title: "Panel",
    description: "En el menú izquierdo: vuelve al resumen cuando quieras.",
    href: "/association",
  },
  "association-nav-campaigns": {
    label: "Menú Campañas",
    title: "Campañas",
    description: "En el menú izquierdo: revisa las campañas de tu asociación.",
    href: "/association/campaigns",
  },
  "association-campaigns-page": {
    label: "Página Campañas",
    title: "Campañas",
    description: "Aquí ves el listado y el detalle de cada campaña.",
    href: "/association/campaigns",
  },
  "association-nav-register": {
    label: "Menú Registrar lote",
    title: "Registrar lote",
    description: "En el menú izquierdo: vincula fibra de un productor a una orden fondeada.",
    href: "/association/lots/register",
  },
  "association-register-page": {
    label: "Página Registrar lote",
    title: "Registrar lote",
    description: "Formulario para registrar un lote en una orden.",
    href: "/association/lots/register",
  },
  "association-nav-disputes": {
    label: "Menú Disputas",
    title: "Disputas",
    description: "En el menú izquierdo: revisa y gestiona disputas abiertas.",
    href: "/association/disputes",
  },
  "association-disputes-page": {
    label: "Página Disputas",
    title: "Disputas",
    description: "Lista de disputas: integridad, reasignación y resolución.",
    href: "/association/disputes",
  },
  "association-kpis": {
    label: "Números del panel",
    title: "Tus números",
    description: "Tarjetas con campañas activas, órdenes fondeadas, lotes y kilos.",
    href: "/association",
  },
  "association-orders": {
    label: "Lista de órdenes (panel)",
    title: "Últimas órdenes",
    description: "En el panel: tabla con las órdenes recientes de tu asociación.",
    href: "/association",
  },
  "ayni-fab": {
    label: "Chat Ayni",
    title: "Ayni",
    description: "El ícono de la llama en la esquina: ábrelo para preguntarme otra vez.",
    href: null,
  },
} as const;

export type AssociationUiHighlightTargetId = keyof typeof ASSOCIATION_UI_HIGHLIGHT_TARGETS;

export const ASSOCIATION_UI_HIGHLIGHT_TARGET_IDS = Object.keys(
  ASSOCIATION_UI_HIGHLIGHT_TARGETS,
) as AssociationUiHighlightTargetId[];

export function isAssociationUiHighlightTargetId(
  value: string,
): value is AssociationUiHighlightTargetId {
  return value in ASSOCIATION_UI_HIGHLIGHT_TARGETS;
}
