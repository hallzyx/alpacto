/**
 * Buyer panel highlight targets (Driver.js data-tour ids).
 * Shared by Ayni chat (API tool) and the web client (spotlight).
 */
export const BUYER_UI_HIGHLIGHT_TARGETS = {
  "buyer-welcome": {
    label: "Encabezado del panel",
    title: "Tu panel",
    description: "Resumen de comprador: campañas, órdenes y fondos reservados.",
    href: "/buyer",
  },
  "buyer-nav-panel": {
    label: "Menú Panel",
    title: "Panel",
    description: "En el menú izquierdo: vuelve al resumen cuando quieras.",
    href: "/buyer",
  },
  "buyer-nav-pricing": {
    label: "Menú Políticas",
    title: "Políticas",
    description: "En el menú izquierdo: precios por categoría de tus campañas.",
    href: "/buyer/pricing",
  },
  "buyer-pricing-page": {
    label: "Página Políticas",
    title: "Políticas de precios",
    description: "Listado de políticas; desde aquí creas o editas precios.",
    href: "/buyer/pricing",
  },
  "buyer-pricing-new": {
    label: "Formulario Nueva política",
    title: "Nueva política de precios",
    description:
      "Formulario: comisión, tolerancia, soles por USD y precios/primas por categoría.",
    href: "/buyer/pricing/new",
  },
  "buyer-nav-campaigns": {
    label: "Menú Campañas",
    title: "Campañas",
    description: "En el menú izquierdo: marcos comerciales con la asociación.",
    href: "/buyer/campaigns",
  },
  "buyer-campaigns-page": {
    label: "Página Campañas",
    title: "Campañas",
    description: "Aquí ves y creas campañas de compra.",
    href: "/buyer/campaigns",
  },
  "buyer-campaigns-new": {
    label: "Formulario Nueva campaña",
    title: "Nueva campaña",
    description:
      "Formulario: Nombre, Asociación, Política de precios, Inicio, Fin y botón Crear campaña.",
    href: "/buyer/campaigns/new",
  },
  "buyer-nav-orders": {
    label: "Menú Órdenes",
    title: "Órdenes",
    description: "En el menú izquierdo: órdenes, fondeo y meta de kilos.",
    href: "/buyer/orders",
  },
  "buyer-orders-page": {
    label: "Página Órdenes",
    title: "Órdenes",
    description: "Listado de tus órdenes: presupuesto, kilos y estado de fondos.",
    href: "/buyer/orders",
  },
  "buyer-orders-new": {
    label: "Nueva orden",
    title: "Nueva orden",
    description: "Formulario para crear una orden y reservar fondos.",
    href: "/buyer/orders/new",
  },
  "buyer-kpis": {
    label: "Números del panel",
    title: "Tus números",
    description: "Tarjetas con campañas, órdenes, presupuesto y kilos comprometidos.",
    href: "/buyer",
  },
  "buyer-orders": {
    label: "Lista de órdenes (panel)",
    title: "Últimas órdenes",
    description: "En el panel: tabla con tus órdenes recientes.",
    href: "/buyer",
  },
  "ayni-fab": {
    label: "Chat Ayni",
    title: "Ayni",
    description: "El ícono de la llama en la esquina: ábrelo para preguntarme otra vez.",
    href: null,
  },
} as const;

export type BuyerUiHighlightTargetId = keyof typeof BUYER_UI_HIGHLIGHT_TARGETS;

export const BUYER_UI_HIGHLIGHT_TARGET_IDS = Object.keys(
  BUYER_UI_HIGHLIGHT_TARGETS,
) as BuyerUiHighlightTargetId[];

export function isBuyerUiHighlightTargetId(value: string): value is BuyerUiHighlightTargetId {
  return value in BUYER_UI_HIGHLIGHT_TARGETS;
}
