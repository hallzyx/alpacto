# Mapa del panel — Productor

Fuente de verdad de la **UI** del rol productor. Úsala para explicar pantallas. No inventes menús ni botones que no estén aquí.

Cuando el usuario pregunte **qué es** un término → explica con `knowledge.md`.  
Cuando pregunte **dónde** / **muéstrame** → `show_ui_location` + este mapa.

## Menú lateral (sidebar)

| Etiqueta en pantalla | Ruta | Target highlight |
|----------------------|------|------------------|
| Panel | `/producer` | `producer-nav-panel` / `producer-welcome` |
| Mis lotes | `/producer/lots` | `producer-nav-lots` / `producer-lots-page` |
| Guía | `/producer/guide` | `producer-nav-guide` |
| Chat Ayni (FAB) | — | `ayni-fab` |

## Panel (`/producer`)

- Encabezado del panel (`producer-welcome`).
- KPI: lotes, liquidados, kilos, estimado (`producer-kpis`).
- Lista / tabla de lotes recientes o vacío (`producer-lots`).
- Enlace a la guía (`producer-guide-link`).
- Banner **Configurar firma** solo si entró con Google y aún hace falta (`producer-session-key`).

## Mis lotes (`/producer/lots`)

- Título / filtros por campaña y orden (`producer-lots-page`).
- Lista de lotes propios; cada uno abre detalle.

### Detalle de lote (`/producer/lots/:id`)

Acciones típicas (botones en pantalla, no por chat):

- Confirmar o declinar (si está pendiente de tu confirmación).
- Ver hallazgos de Ayni Auditor.
- Solicitar nuevo pesaje (si aplica).
- Aceptar liquidación (si Ayni pasó o aviso permitido y el lote está listo).

## Guía (`/producer/guide`)

- Recorrido escrito del flujo fibra → pago.
- Puede abrir el chat de Ayni.

## Tour de bienvenida

- Recorrido guiado (Driver.js) la primera vez; se puede repetir con “Tour del panel”.
- No es lo mismo que `show_ui_location` (eso es un spotlight puntual tras una pregunta).

## Qué NO inventar

- El productor **no** crea campañas, órdenes ni registra lotes.
- No inventes menús de “Financiar”, “Políticas” o “Disputas” en este rol (son de otros roles).
- Acciones de dinero / peso / liquidación: siempre el botón de la app, no el chat.
