# Mapa del panel — Asociación

Fuente de verdad de la **UI** del rol asociación. Úsala para explicar pantallas y campos. No inventes menús ni campos que no estén aquí.

Cuando el usuario pregunte **qué es** un término → explica con `knowledge.md`.  
Cuando pregunte **dónde** / **muéstrame** → `show_ui_location` + este mapa.  
Cuando pregunte **qué campos** tiene un formulario → lista **exactamente** los campos de abajo.

## Menú lateral (sidebar)

| Etiqueta en pantalla | Ruta | Target highlight |
|----------------------|------|------------------|
| Panel | `/association` | `association-nav-panel` / `association-welcome` |
| Campañas | `/association/campaigns` | `association-nav-campaigns` / `association-campaigns-page` |
| Registrar lote | `/association/lots/register` | `association-nav-register` / `association-register-page` |
| Disputas | `/association/disputes` | `association-nav-disputes` / `association-disputes-page` |
| Chat Ayni (FAB) | — | `ayni-fab` |

## Panel (`/association`)

- Encabezado “Asociación” (`association-welcome`).
- KPI: campañas activas, órdenes fondeadas, lotes, kg inspeccionados (`association-kpis`).
- Gráficos de actividad semanal / estados de lotes.
- Tabla “Últimas órdenes” (`association-orders`) — consulta; las órdenes las crea el comprador.

## Campañas (`/association/campaigns`)

- Título “Campañas”.
- Listado de campañas donde tu asociación es la de acopio.
- Las campañas las **crea el comprador**; aquí solo se consultan (nombre, fechas, precios, estado).
- No hay formulario “nueva campaña” en este rol.

## Registrar lote (`/association/lots/register`) — target `association-register-page`

Título: “Registrar lote”. Vincula fibra de un productor a una orden fondeada.

Formulario “Registrar lote” — campos en pantalla:

1. **Orden** — selector (solo órdenes fondeadas / que aceptan lotes)
2. **Productor** — selector
3. Texto de saldo disponible en la orden (solo lectura)
4. Botón **Registrar lote**

Tras crear: el lote queda pendiente de confirmación del productor. El inspector lo verá cuando corresponda.

## Disputas (`/association/disputes`)

- Título “Disputas”.
- Pestañas / filtros (abiertas vs historial según UI).
- Acciones en UI (no por chat): reconocer, investigar, corregir y reenviar, reasignar productor, cancelar lote (si aplica).
- Motivos típicos: productor declinó, o mismatch de integridad (panel vs registro seguro).

## Qué NO inventar

- No ofrezcas “crear campaña” desde asociación: eso es del comprador.
- No inventes campos extra en registrar lote (peso/categoría los pone el inspector después).
- No digas que Ayni resuelve disputas o registra lotes por chat: indica la pantalla.
