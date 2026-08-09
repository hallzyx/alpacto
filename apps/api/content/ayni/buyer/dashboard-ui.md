# Mapa del panel — Comprador

Fuente de verdad de la **UI** del rol comprador. Úsala para explicar pantallas y campos. No inventes menús ni campos que no estén aquí.

Cuando el usuario pregunte **qué es** un término → explica con `knowledge.md`.  
Cuando pregunte **dónde** / **muéstrame** → `show_ui_location` + este mapa.  
Cuando pregunte **qué campos** tiene un formulario → lista **exactamente** los campos de abajo.

## Menú lateral (sidebar)

| Etiqueta en pantalla | Ruta | Target highlight |
|----------------------|------|------------------|
| Panel | `/buyer` | `buyer-nav-panel` / `buyer-welcome` |
| Políticas | `/buyer/pricing` | `buyer-nav-pricing` / `buyer-pricing-page` |
| → Listado | `/buyer/pricing` | (mismo) |
| → Nueva política | `/buyer/pricing/new` | `buyer-pricing-new` |
| Campañas | `/buyer/campaigns` | `buyer-nav-campaigns` / `buyer-campaigns-page` |
| → Listado | `/buyer/campaigns` | (mismo) |
| → Nueva campaña | `/buyer/campaigns/new` | `buyer-campaigns-new` |
| Órdenes | `/buyer/orders` | `buyer-nav-orders` / `buyer-orders-page` |
| → Listado | `/buyer/orders` | (mismo) |
| → Nueva orden | `/buyer/orders/new` | `buyer-orders-new` |
| Chat Ayni (FAB) | — | `ayni-fab` |

## Panel (`/buyer`)

- Encabezado “Comprador” + atajos a Políticas y Nueva orden (`buyer-welcome`).
- Tarjetas KPI: campañas activas, órdenes, presupuesto total, kg comprometidos (`buyer-kpis`).
- Gráficos de presupuesto / estados.
- Tabla “Últimas órdenes” (`buyer-orders`).

## Políticas de precios

### Listado (`/buyer/pricing`)

- Título “Políticas de precios”.
- Botón **Nueva política**.
- Lista de políticas propias (versión, comisión, categorías).

### Formulario nueva política (`/buyer/pricing/new`) — target `buyer-pricing-new`

Campos en pantalla:

1. **Comisión asociación (%)**
2. **Tolerancia peso Ayni (%)**
3. **Soles por USD (demo)** — tipo de cambio demo
4. Filas de categorías (típicamente FINE / MEDIUM / COARSE):
   - **Código**
   - **Etiqueta**
   - **Precio S/ / kg**
   - **Prima S/ / kg**
5. Botón de guardar / crear política

**Política** = reglas de precio por categoría + comisión + tolerancia + FX demo. Se **elige** al crear una campaña; no es la campaña en sí.

## Campañas

### Listado (`/buyer/campaigns`)

- Título “Campañas”.
- Botón **Nueva campaña**.
- Listado + detalle de campaña seleccionada.

### Formulario nueva campaña (`/buyer/campaigns/new`) — target `buyer-campaigns-new`

Título: “Nueva campaña”. Subtítulo: marco comercial para próximas órdenes.  
Sección “Datos de la campaña”.

Campos en pantalla (en este orden):

1. **Nombre** — texto (ej. “Campaña Arequipa 2026”)
2. **Asociación** — selector
3. **Política de precios** — selector (muestra versión, comisión, categorías)
   - Enlace: “¿Necesitas otros precios? Crear política nueva”
4. Caja de resumen: precios Fino / Medio / Grueso y tasa demo (solo lectura según la política elegida)
5. **Inicio** — fecha (ventana de la campaña)
6. **Fin** — fecha
7. Botón **Crear campaña**

Admin puede ver además selector de **Comprador**; el comprador normal no.

## Órdenes

### Listado (`/buyer/orders`)

- Título “Órdenes”.
- Botón **Nueva orden**.
- Cards/listado con meta kg, presupuesto, estado de fondos.

### Formulario nueva orden (`/buyer/orders/new`) — target `buyer-orders-new`

Campos en pantalla:

1. **Campaña** — selector (enlace a ver/crear campañas)
2. Detalle compacto de la campaña elegida (solo lectura)
3. **Referencia** — texto (ej. ALP-2026-001)
4. **Meta de fibra (kg)** — número
5. Caja “Qué vas a fondear (en vivo)” — presupuesto estimado según política (solo lectura)
6. Botón para crear la orden

Después, en el detalle de la orden, el botón **Financiar orden** deposita en la cuenta de garantía (demo Stripe Sandbox).

### Detalle de orden (`/buyer/orders/:id`)

- Referencia, campaña, presupuesto, restante, estado, lotes asociados, financiar si aplica.

## Qué NO inventar

- No digas que el form de campaña solo tiene nombre / asociación / política: **siempre incluye Inicio y Fin**.
- No digas que Ayni llena el formulario por el usuario: solo explica o señala.
- No inventes menús (no hay “Tesorería”, “Wallet”, etc. en este rol).
