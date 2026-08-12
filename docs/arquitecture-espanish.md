# Arquitectura

¿Necesitas la versión en inglés? Ve a [ARCHITECTURE.md](./ARCHITECTURE.md).

Alpacto separa la UX del navegador, la orquestación en la API, el trabajo asíncrono de auditoría, el almacenamiento de objetos y la liquidación en Arbitrum Sepolia. PostgreSQL es la fuente de verdad off-chain del estado de producto; el contrato Stylus `AlpactoCore` es la autoridad on-chain de liquidación y attestations.

Este documento es la **referencia principal de arquitectura** para revisores (jurado de hackathon, auditores, nuevos maintainers). Los runbooks operativos están en [Getting Started](GETTING_STARTED.md) y [Operations](OPERATIONS.md); detalle de cadena en [Arbitrum](ARBITRUM.md); detalle del auditor en [Ayni](AYNI.md).

## Camino rápido

1. Lee **contexto del sistema** y **componentes en runtime**.
2. Lee **Ayni en la arquitectura** (auditor vs chats por rol — tools y conciencia del dashboard).
3. Recorre los diagramas de **Ciclo de vida producto y cadena** (fondeo → lote → auditoría → liquidación); sigue los enlaces para profundidad de firmantes/ABI.
4. Usa [Configuration](CONFIGURATION.md) para variables de entorno y [Arbitrum](ARBITRUM.md) para firmantes / explorers.

## Principios de diseño

| Principio | Significado en Alpacto |
| --- | --- |
| UX off-chain primero | Postgres impulsa estados de producto, listados, disputas y respuestas del chat. La cadena es autoridad de liquidación / attestation. |
| Cripto detrás de AA | El usuario ve flujos Web2; ZeroDev Kernel + paymaster ocultan gas y EOAs cuando es posible. |
| Los agentes no mueven dinero | El auditor Ayni solo atestigua; el chat Ayni solo lee (y puede abrir disputas de integridad). La liquidación es productor / API + política de sesión Kernel. |
| Matemática de dinero determinista | Liquidación y comparación de peso viven en `@alpacto/domain` (enteros), no en el LLM. |
| Aislamiento de tenant en chat | Las tools de cada rol acotan toda consulta al usuario / organización autenticada. |
| Conocimiento explícito de UI | El chat Ayni no “ve” el DOM; usa `dashboard-ui.md` curado + catálogos de targets de highlight. |

## Contexto del sistema

```mermaid
flowchart LR
    Web[Web Next.js :3000]
    API[API Fastify :4000]
    AyniW[Worker auditoría Ayni]
    Chat[Chats Ayni por rol en API]
    DB[(PostgreSQL)]
    Redis[(Redis BullMQ)]
    MinIO[MinIO evidencias]
    ZD[ZeroDev bundler paymaster]
    Core[AlpactoCore Stylus]
    USDC[Circle test USDC]
    Sepolia[Arbitrum Sepolia]
    LLM[DeepSeek / OpenAI]

    Web -->|REST + JWT| API
    Web -->|Highlights Driver.js| Web
    API --> Chat
    Chat --> LLM
    Chat --> DB
    API --> DB
    API --> Redis
    API --> MinIO
    Redis --> AyniW
    AyniW --> DB
    AyniW --> MinIO
    AyniW --> LLM
    API --> ZD
    AyniW --> ZD
    ZD --> Sepolia
    Core --> Sepolia
    USDC --> Sepolia
    API --> Core
    AyniW --> Core
```

## Layout del monorepo (arquitectura)

| Ruta | Rol |
| --- | --- |
| `apps/web` | Dashboards por rol, auth ZeroDev del productor, chat Ayni + tours/highlights Driver.js |
| `apps/api` | Fastify: auth, Stripe, lotes/órdenes, liquidación, **chats Ayni por rol**, encolar auditorías |
| `apps/ayni-worker` | Consumidor BullMQ: OCR, compare de dominio, reporte de auditoría, `submitAuditAttestation` |
| `packages/database` | Schema Drizzle + migraciones (sistema de registro) |
| `packages/domain` | Liquidación / comparación entera (sin LLM) |
| `packages/shared-schemas` | Zod + **catálogos de targets UI** (`*-ui-targets.ts`) |
| `packages/zero-dev` | Clientes Kernel, paymaster, helpers de sesión, seguridad de UserOps |
| `packages/contracts` | Stylus `alpacto-core` (+ `mock-usdc` local) |
| `apps/api/content/ayni/` | Knowledge runtime en español para chats (`knowledge.md` + `dashboard-ui.md` por rol) |
| `docs/` | Documentación de arquitectura / ops para maintainers (este archivo) |

## Componentes en runtime

| Componente | Puerto | Responsabilidad | ¿Guarda secretos? |
| --- | ---: | --- | --- |
| `apps/web` | 3000 | UX por rol, auth ZeroDev productor, cliente de chat, spotlight UI | No (solo `NEXT_PUBLIC_*`) |
| `apps/api` | 4000 | Auth, webhooks Stripe, lotes/órdenes, liquidación, **chat Ayni por rol** | Sí: JWT, Stripe, treasury, S3, keys AI, material de sesión productor |
| `apps/ayni-worker` | — | Pipeline de auditoría BullMQ, OCR, UserOps de attestation | Sí: DB, S3, OpenAI/DeepSeek, sesión `AYNI_*` |
| PostgreSQL | 5432 | Usuarios, orgs, órdenes, lotes, auditorías, liquidaciones, disputas | Credenciales DB |
| Redis | 6379 | Colas BullMQ | Password opcional (ninguna en compose MVP) |
| MinIO | 9000 / 9001 | Objetos de evidencia + consola | Access keys S3 |
| Stripe CLI (compose) | — | Reenvía webhooks de test a `api:4000` | Stripe secret key |
| `@alpacto/zero-dev` | — | Clientes Kernel, paymaster, helpers de sesión | Usado por API/worker con secretos de env |
| `packages/contracts` | — | Stylus `alpacto-core` + `mock-usdc` local | Deploy keys en env |

### API

La API:

- emite JWTs para login demo y sesiones ZeroDev de productor;
- crea órdenes / funding intents y maneja Stripe `checkout.session.completed`;
- dispara fondeo on-chain vía UserOps del Kernel SA del comprador;
- acepta inspecciones y encola auditorías Ayni;
- condiciona el accept de liquidación a auditoría `pass` / `warning`;
- hospeda endpoints de chat por rol (`/ayni/producer-chat`, `/ayni/association-chat`, `/ayni/buyer-chat`, `/ayni/guide-chat`);
- carga documentos runtime concatenados con `loadAyniRoleDocuments(role)`.

### Web

Las rutas de producto viven bajo `(fullscreen)` (landing, login, auth productor) y `(product)` (dashboards por rol). No hay UI Scaffold `/debug` ni `/blockexplorer`. El chat flotante Ayni se monta por rol en `AppShell`; los targets de highlight usan anclas `data-tour` compartidas con los catálogos de la API.

---

## Ayni en la arquitectura (dos caras)

**Ayni es una sola marca de producto con dos caras en runtime.** Confundirlas es el error de arquitectura más común.

| Cara | Proceso | Propósito | ¿Puede mover fondos? |
| --- | --- | --- | --- |
| **Ayni Auditor** | `apps/ayni-worker` | OCR de evidencia + compare determinista + attestation on-chain | **No** |
| **Ayni Guía / chat por rol** | Dentro de `apps/api` | Explicar reglas, consultar data del tenant, opcionalmente señalar UI | **No** (salvo abrir una fila de disputa de integridad en Postgres) |

```mermaid
flowchart TB
    subgraph Auditor["Ayni Auditor (worker)"]
        Q[Job BullMQ de auditoría]
        V[Extractores de visión]
        D["Matemática @alpacto/domain"]
        R[audit_runs / findings]
        A[submitAuditAttestation]
        Q --> V --> D --> R --> A
    end

    subgraph Chat["Chat Ayni por rol (API)"]
        U[Mensaje de usuario + JWT]
        S[System prompt = knowledge + dashboard-ui]
        T[Set cerrado de tools por rol]
        H[uiActions opcionales → Driver.js]
        U --> S --> T
        T --> H
    end

    Insp[Evidencia del inspector] --> Q
    A --> Core[AlpactoCore]
    Web[UI de chat web] --> U
    H --> Web
```

### 1) Ayni Auditor (worker asíncrono)

Detalle operativo: [Ayni](AYNI.md). A nivel arquitectura:

1. El inspector sube evidencia (`POST /evidence/upload` → MinIO) y envía peso + categoría.
2. La API persiste la inspección y encola un job BullMQ.
3. El worker carga contexto y ejecuta visión **obligatoria** (fixture u OpenAI — nunca se salta en el camino demo).
4. `@alpacto/domain` calcula y compara (p. ej. tolerancia de peso **1%**).
5. El worker escribe `audit_runs` / `audit_findings` y un hash de reporte.
6. Si existe `onchain_lot_id`, la session key de ZeroDev envía solo `submitAuditAttestation` (`AUDITOR_AGENT_ROLE`).
7. El lote pasa a revisable (`ready_for_review` / `review_required`, etc.). El accept de liquidación se bloquea salvo auditoría `pass` o `warning`.

#### Set cerrado de tools del auditor

| Tool | Propósito |
| --- | --- |
| `get_audit_context` | Cargar lote, inspección, precios, metadata de evidencia |
| `extract_scale_evidence` | OCR de foto de balanza (**obligatorio**) |
| `extract_classification_document` | OCR de ficha de clasificación (**obligatorio**) |
| `calculate_settlement` | Matemática entera determinista vía `@alpacto/domain` |
| `compare_audit_values` | Declarado vs observado |
| `create_audit_report` | Persistir findings + hash de reporte |
| `submit_audit_attestation` | Solo UserOp de attestation |

El LLM solo puede invocar estas tools. Los cálculos financieros están prohibidos en la capa del modelo.

### 2) Chat Ayni por rol (síncrono, en la API)

El chat **no** es el worker. Es un loop de tool-calling DeepSeek dentro de Fastify, autenticado con JWT y con rate limit por usuario.

| Endpoint | Roles | Cliente |
| --- | --- | --- |
| `POST /ayni/producer-chat` | productor (admin en demos) | `AyniProducerChat` |
| `POST /ayni/association-chat` | asociación | `AyniAssociationChat` |
| `POST /ayni/buyer-chat` | comprador | `AyniBuyerChat` |
| `POST /ayni/guide-chat` | productor (+ admin) | Chat legado de la Guía (sin tools); el FAB usa `producer-chat` |

#### Cómo arma el chat su “cerebro”

```text
loadAyniRoleDocuments(role)
  = content/ayni/{role}/knowledge.md
  + content/ayni/{role}/dashboard-ui.md
```

| Documento | Qué enseña al modelo |
| --- | --- |
| `knowledge.md` | Reglas de lenguaje, glosario de producto, acciones permitidas/prohibidas, política de integridad |
| `dashboard-ui.md` | Etiquetas **exactas** del sidebar, rutas y listas de campos de formularios (para que no invente pantallas) |

Índice: `apps/api/content/ayni/README.md`. Loader: `apps/api/src/lib/ayni-knowledge.ts`.

Los system prompts también codifican:

- **Dónde vs qué**: `show_ui_location` solo para pedidos de ubicación (“dónde / muéstrame”); preguntas conceptuales (“qué es…”) solo texto.
- **Sin jerga cripto** hacia el usuario final (preferir “cuenta de garantía”, “registro seguro”).
- **Guardrails de tenant**: nunca otros compradores / asociaciones / secretos admin.

#### Sets de tools del chat (datos + UI)

**Productor** (`ayni-producer-tools.ts`):

| Tool | Propósito |
| --- | --- |
| `list_my_lots` / `get_my_lot` | Solo lotes propios |
| `get_my_lot_settlement` | Fila de liquidación en Postgres |
| `get_my_order_capacity` | Capacidad restante en órdenes donde ya participa |
| `get_my_ayni_findings` | Últimos hallazgos de auditoría del lote propio |
| `verify_lot_integrity` | Cruzar liquidación Postgres vs lote on-chain (ver abajo) |
| `open_integrity_dispute` | Abrir disputa `data_mismatch` tras mismatch confirmado |
| `show_ui_location` | Devolver un `uiAction` de highlight para Driver.js |

**Asociación** (`ayni-association-tools.ts`): campañas, órdenes, lotes, disputas, liquidaciones, hallazgos Ayni, capacidad de orden, `show_ui_location` — todo acotado al membership de la organización.

**Comprador** (`ayni-buyer-tools.ts`): órdenes propias, fondeo, lotes de la orden, precios de campaña, liquidación de lote (solo lectura), `show_ui_location`.

Las tools del chat **nunca** fondean órdenes, aceptan liquidación, registran lotes ni resuelven disputas. Eso sigue siendo HTTP + acciones de UI.

#### Cómo “conoce” el dashboard el chat (sin visión del DOM)

El chat Ayni **no** toma capturas ni navega el árbol React en vivo. La conciencia del dashboard es intencional y versionada:

```mermaid
flowchart LR
    MD[dashboard-ui.md por rol]
    CAT["shared-schemas *-ui-targets.ts"]
    DOM["Anclas data-tour en Web"]
    TOOL[show_ui_location]
    API[Chat responde uiActions]
    DRV[Spotlight Driver.js]

    MD --> Prompt[System prompt]
    CAT --> TOOL
    TOOL --> API
    API --> DRV
    CAT -. mismos ids .-> DOM
    DOM --> DRV
```

1. **Mapa estático** — `dashboard-ui.md` lista menús, rutas y campos de formularios (ej. nueva campaña: Nombre, Asociación, Política, **Inicio**, **Fin**).
2. **Catálogo de targets** — `@alpacto/shared-schemas` define ids, títulos, descripciones y `href` opcional (`producer-ui-targets.ts`, `association-ui-targets.ts`, `buyer-ui-targets.ts`).
3. **Anclas DOM** — la web marca los mismos ids con `data-tour="…"` (sidebar + headers/forms).
4. **Tool** — el modelo llama `show_ui_location({ target })` cuando el usuario pide ubicación.
5. **Cliente** — `AyniGuideChat` cierra el drawer, navega si el `href` difiere, y `applyAyniUiHighlightAction` ejecuta Driver.js sobre el ancla (con fallbacks menú→página).

El tour de onboarding del productor (Driver.js multi-paso) es distinto de los spotlights V2 del chat; ambos comparten el vocabulario `data-tour`.

#### Verificación de integridad (Postgres ↔ on-chain) — arquitectura

Hoy solo el chat de **productor** expone la verificación completa de integridad:

| Capa | Ubicación |
| --- | --- |
| Tool | `verify_lot_integrity` |
| Implementación | `apps/api/src/lib/verify-lot-integrity.ts` |
| Lectura on-chain | `readLotOnchain` en `onchain-ids.ts` |
| Política en copy | `content/ayni/producer/knowledge.md` |

Resumen de comportamiento:

- Lee lote + liquidación desde **PostgreSQL**.
- Si aún no hay liquidación / pago local de demo / cadena no configurada → modos informativos (sin fingir un “match”).
- Si hay liquidación con cadena real → lee el lote en **AlpactoCore** y compara dirección del productor, estado, versión aceptada, quote hash y campos del split USDC.
- Con mismatch confirmado → el chat puede llamar `open_integrity_dispute` (`reason_code = data_mismatch`) para la UI de Disputas de la asociación.

Los chats de asociación/comprador pueden leer liquidación **desde Postgres** (`get_*_settlement`) pero no ejecutan la tool de cruce on-chain.

---

## Ciclo de vida producto y cadena (vista de arquitectura)

Esta sección mapea **quién hace qué** y **qué almacén se actualiza**. Matrices de firmantes, ABIs y env viven en [Arbitrum](ARBITRUM.md). OCR/tools del auditor viven en [Ayni](AYNI.md) (y la sección Ayni arriba). Guion demo: [Demo](DEMO.md).

### Columna vertebral end-to-end

```mermaid
flowchart TD
    P[Comprador: política de precios] --> C[Comprador: campaña]
    C --> O[Comprador: orden]
    O --> F[Stripe → escrow on-chain]
    F --> R[Asociación: registrar lote]
    R --> Conf{¿Productor confirma?}
    Conf -->|sí| Insp[Inspector: pesaje + evidencia]
    Conf -->|declina| Disp[Asociación: UI Disputas]
    Disp -->|corregir / reasignar| Conf
    Disp -->|cancelar| X[Lote cerrado]
    Insp --> Aud[Worker auditor Ayni]
    Aud -->|pass / warning| Dec[Productor: aceptar liquidación]
    Aud -->|review_required| RW[Productor: pedir nuevo pesaje]
    RW --> Insp
    Dec --> Pay[settleLot splits / payout demo local]
```

Postgres lleva el estado UX del producto; `AlpactoCore` lleva escrow, ciclo del lote, attestations y splits cuando el path de cadena está configurado.

### 1) Setup comercial (comprador)

```mermaid
flowchart LR
    Pol["/buyer/pricing — política"] --> Camp["/buyer/campaigns — campaña"]
    Camp --> Ord["/buyer/orders — orden"]
```

- **Política** = categorías, precios, comisión asociación, tolerancia de peso, FX demo.
- **Campaña** = asociación + política + ventana **inicio/fin**.
- **Orden** = referencia, meta kg, presupuesto estimado; el fondeo es un paso aparte.

Mapas de campos UI: `apps/api/content/ayni/buyer/dashboard-ui.md`.

### 2) Fondear orden (Stripe → escrow)

```mermaid
sequenceDiagram
    autonumber
    participant Buyer as UI / Kernel SA comprador
    participant API as API
    participant Stripe as Stripe test
    participant Core as AlpactoCore

    Buyer->>API: Crear orden (Postgres)
    Buyer->>API: Iniciar Checkout
    Stripe->>API: checkout.session.completed
    API->>API: Marcar funding intent pagado
    API->>Buyer: UserOp approve USDC + buyerFundOrder
    Buyer->>Core: Escrow USDC
    API->>API: Orden funded / accepting_lots
```

Separación arquitectónica: **Stripe prueba la intención fiat**; el **Kernel SA mueve USDC de test** al escrow. Nombres de calls y módulos: [Arbitrum — on-chain flows](ARBITRUM.md#on-chain-flows--application-modules).

### 3) Registrar lote → confirmación / disputa del productor

```mermaid
flowchart TD
    Assoc[Asociación registra lote] --> PG[(Postgres lote pendiente de confirmación)]
    Assoc --> OC[registerLot on-chain si la orden está on-chain]
    PG --> Prod{Productor}
    Prod -->|confirma| Reg[Registrado — listo para inspeccionar]
    Prod -->|declina| D[Cola de disputas]
    D --> A1[Corregir + reenviar]
    D --> A2[Reasignar productor]
    D --> A3[Cancelar lote si no hay inspección]
    A1 --> Prod
```

- El chat Ayni **no** registra lotes ni resuelve disputas; lo hace la UI de asociación.
- Las disputas de integridad (`data_mismatch`) desde `verify_lot_integrity` también caen en Disputas.

### 4) Inspección → auditoría → decisión del productor

```mermaid
flowchart TD
    Insp[Inspector: peso + categoría + evidencia] --> MinIO[(MinIO)]
    Insp --> API[API persiste inspección]
    API --> Q[Job BullMQ de auditoría]
    Q --> W[Worker Ayni]
    W --> Res{Resultado}
    Res -->|pass / warning| Ready[Productor puede aceptar liquidación]
    Res -->|review_required / unreadable| Block[Accept de liquidación bloqueado]
    Block --> RW[Opcional: pedir nuevo pesaje]
    RW --> Insp
```

Tools del worker, modos de visión y límites de attestation: [Ayni](AYNI.md) + sección **Ayni Auditor** arriba. Refs on-chain: `submitInspectionReference` y luego `submitAuditAttestation` ([Arbitrum](ARBITRUM.md)).

### 5) Nuevo pesaje (productor)

```mermaid
sequenceDiagram
    autonumber
    participant Prod as Productor UI sesion
    participant API as API
    participant Core as AlpactoCore

    Prod->>API: Solicitar nuevo pesaje
    API->>API: Gate por estado de lote + auditoria
    API->>Prod: UserOp requestReweighing
    Prod->>Core: requestReweighing
```

Después, el inspector vuelve a pesar y Ayni audita la nueva versión de inspección. La política de sesión solo permite `requestReweighing` / `acceptSettlement` / `settleLot` para la key del productor — detalle en [Arbitrum — ZeroDev / who signs](ARBITRUM.md#zerodev-on-arbitrum-sepolia).

### 6) Accept de liquidación

```mermaid
flowchart TD
    Gate{¿Última auditoría pass o warning?} -->|no| Stop[API rechaza accept]
    Gate -->|sí| Path{¿Cadena configurada?}
    Path -->|sí| Acc[UserOp acceptSettlement]
    Acc --> Set[settleLot — splits del escrow]
    Path -->|demo local| Loc[DEMO_LOCAL_PAYOUT — solo Postgres]
    Set --> Done[Lote liquidado]
    Loc --> Done
```

Cuando se cumple la capacidad, el comprador puede `withdrawRemainder` del remanente ([Arbitrum](ARBITRUM.md)).

### 7) Paths de auth del productor (arquitectura)

```mermaid
flowchart LR
    Seed[Kernel demo Martina] --> Sess[Sesión limitada / path servidor]
    Live[Google OTP ZeroDev o Passkey WebAuthn] --> Grant[Grant de session-key en API]
    Grant --> Sess
    Sess --> Acts[reweigh · accept · settle]
```

- **Seed**: Kernel predecible para demos Sepolia (`yarn seed:wallets`).
- **Live**: ZeroDev wallet-react (Google / Email OTP) o Passkey WebAuthn, luego grant de session-key para actuar sin EOA caliente en el browser en cada call.
- Quién firma qué: [Arbitrum — Who signs what](ARBITRUM.md#who-signs-what).

### 8) Verificación admin (demo)

`GET /admin/users` lista emails, roles, direcciones Kernel, hint de origen (`demo_seed` vs `live`) y USDC on-chain — para verificación de jurado/ops, no el flujo diario de producto. UI: `/admin/users`.

### 9) Highlight del chat (UI V2)

Cubierto bajo **Chat Ayni por rol** arriba; el diagrama se mantiene aquí como índice del ciclo:

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuario
    participant Web as Chat web
    participant API as Chat Ayni API
    participant LLM as DeepSeek
    participant DOM as Anclas data-tour

    U->>Web: Pregunta de ubicación
    Web->>API: POST /ayni/*-chat
    API->>LLM: system + tools + historial
    LLM->>API: show_ui_location(target)
    API->>Web: reply + uiActions
    Web->>Web: cierra chat, navega si hace falta
    Web->>DOM: highlight Driver.js
```

## Propiedad de los datos

| Dato | Fuente de verdad |
| --- | --- |
| Usuarios, orgs, campañas, políticas de precios | PostgreSQL |
| Estado UX de órdenes/lotes, auditorías, disputas | PostgreSQL |
| Blobs de evidencia | MinIO (`S3_BUCKET`) |
| Saldos de escrow, attestations, splits de liquidación | `AlpactoCore` en Arbitrum Sepolia |
| Direcciones Kernel de usuarios seed | PostgreSQL `users.smart_account_address` (desde `seed:wallets`) |
| Registro ABI/dirección desplegada para admin | `apps/web/contracts/deployedContracts.ts` |
| Copy de producto del chat + mapa UI | `apps/api/content/ayni/{role}/*.md` (runtime, español) |
| Ids de targets de highlight | `@alpacto/shared-schemas` + `data-tour` coincidentes en web |

## Límites de confianza

- El navegador no es de confianza: solo `NEXT_PUBLIC_API_URL` y `NEXT_PUBLIC_ZERODEV_PROJECT_ID` son visibles en cliente por diseño.
- `TREASURY_PRIVATE_KEY`, secretos Stripe, JWT secret, material de sesión Ayni y keys S3 permanecen en env de servidor.
- El auditor Ayni no puede mover fondos (call policy + `AUDITOR_AGENT_ROLE` solo attestation).
- El chat Ayni no puede fondear, liquidar ni registrar lotes; las disputas de integridad son filas Postgres para la UI de asociación.
- Las session keys del productor se limitan a `acceptSettlement`, `settleLot` y `requestReweighing` en el core.
- Las tools del chat aplican scope por rol (productor dueño de lotes; asociación dueña de org; comprador dueño de órdenes).
- Compose publica puertos de Postgres/Redis/MinIO por conveniencia MVP — endurecer antes de exposición pública en VPS ([Security](SECURITY.md)).

## Documentos relacionados

- [Architecture (English)](./ARCHITECTURE.md)
- [Getting Started](GETTING_STARTED.md)
- [Configuration](CONFIGURATION.md)
- [Arbitrum](ARBITRUM.md)
- [Ayni](AYNI.md) — auditor + guía (chats por rol)
- [Product evolution](PRODUCT_EVOLUTION.md) — feedback → onboarding → navegación asistida por Ayni
- [Operations](OPERATIONS.md)
- [Security](SECURITY.md)
- [Especificación de producto](../ALPACTO_PRD.md)
- Índice de knowledge runtime del chat: `apps/api/content/ayni/README.md`
