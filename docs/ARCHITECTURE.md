# Architecture

Need the Spanish version? See [arquitecture-espanish.md](./arquitecture-espanish.md).

Alpacto separates browser UX, API orchestration, async audit work, object storage, and Arbitrum Sepolia settlement. PostgreSQL is the off-chain system of record for product state; Stylus `AlpactoCore` is the on-chain settlement authority.

This document is the **primary architecture reference** for reviewers (hackathon jury, auditors, new maintainers). Operational runbooks live elsewhere ([Getting Started](GETTING_STARTED.md), [Operations](OPERATIONS.md)); chain specifics in [Arbitrum](ARBITRUM.md); audit deep-dive in [Ayni](AYNI.md).

## Quick path

1. Read **system context** and **runtime components**.
2. Read **Ayni in the architecture** (auditor vs role chats — tools and dashboard awareness).
3. Skim **Product & chain lifecycle** diagrams (funding → lot → audit → settle); follow links for signer/ABI depth.
4. Use [Configuration](CONFIGURATION.md) for env vars and [Arbitrum](ARBITRUM.md) for signers / explorers.

## Design principles

| Principle | Meaning in Alpacto |
| --- | --- |
| Off-chain first UX | Postgres drives product status, lists, disputes, and chat answers. Chain is the settlement / attestation authority. |
| Crypto behind AA | End users see Web2 flows; ZeroDev Kernel + paymaster hide gas and EOAs where possible. |
| Agents never move money | Ayni auditor only attests; chat Ayni only reads (and opens integrity disputes). Settlement is producer / API + Kernel session policy. |
| Deterministic money math | Settlement and weight compare run in `@alpacto/domain` (integer math), not in the LLM. |
| Tenant isolation in chat | Role tools scope every query to the authenticated user / organization. |
| Explicit UI knowledge | Chat Ayni does not “see” the DOM; it uses curated `dashboard-ui.md` + highlight target catalogs. |

## System context

```mermaid
flowchart LR
    Web[Web Next.js :3000]
    API[API Fastify :4000]
    AyniW[Ayni audit worker]
    Chat[Ayni role chats in API]
    DB[(PostgreSQL)]
    Redis[(Redis BullMQ)]
    MinIO[MinIO evidence]
    ZD[ZeroDev bundler paymaster]
    Core[AlpactoCore Stylus]
    USDC[Circle test USDC]
    Sepolia[Arbitrum Sepolia]
    LLM[DeepSeek / OpenAI]

    Web -->|REST + JWT| API
    Web -->|Driver.js highlights| Web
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

## Monorepo layout (architectural)

| Path | Role |
| --- | --- |
| `apps/web` | Next.js role dashboards, ZeroDev producer auth UI, Ayni chat + Driver.js tours/highlights |
| `apps/api` | Fastify: auth, Stripe, lots/orders, settlement orchestration, **Ayni role chats**, enqueue audits |
| `apps/ayni-worker` | BullMQ consumer: vision OCR, domain compare, audit report, `submitAuditAttestation` |
| `packages/database` | Drizzle schema + migrations (system of record) |
| `packages/domain` | Integer settlement / comparison (no LLM) |
| `packages/shared-schemas` | Zod + **UI highlight target catalogs** (`*-ui-targets.ts`) |
| `packages/zero-dev` | Kernel clients, paymaster, session helpers, UserOp safety |
| `packages/contracts` | Stylus `alpacto-core` (+ local `mock-usdc`) |
| `apps/api/content/ayni/` | Runtime Spanish knowledge for chats (`knowledge.md` + `dashboard-ui.md` per role) |
| `docs/` | Maintainer architecture / ops (this file) |

## Runtime components

| Component | Port | Responsibility | Owns secrets? |
| --- | ---: | --- | --- |
| `apps/web` | 3000 | Role UX, producer ZeroDev auth UI, chat client, UI spotlight | No (only `NEXT_PUBLIC_*`) |
| `apps/api` | 4000 | Auth, Stripe webhooks, lots/orders, settlement, **role-scoped Ayni chat** | Yes: JWT, Stripe, treasury, S3, AI keys, producer session material |
| `apps/ayni-worker` | — | BullMQ audit pipeline, vision OCR, attestation UserOps | Yes: DB, S3, OpenAI/DeepSeek, `AYNI_*` session |
| PostgreSQL | 5432 | Users, orgs, orders, lots, audits, settlements, disputes | DB credentials |
| Redis | 6379 | BullMQ queues | Optional password (none in MVP compose) |
| MinIO | 9000 / 9001 | Evidence objects + console | S3 access keys |
| Stripe CLI (compose) | — | Forwards test webhooks to `api:4000` | Stripe secret key |
| `@alpacto/zero-dev` | — | Kernel clients, paymaster, session helpers | Used by API/worker with env secrets |
| `packages/contracts` | — | Stylus `alpacto-core` + local `mock-usdc` | Deploy keys in env |

### API

The API:

- issues JWTs for demo login and producer ZeroDev sessions;
- creates orders / funding intents and handles Stripe `checkout.session.completed`;
- triggers on-chain funding via buyer Kernel SA UserOps;
- accepts inspection submissions and enqueues Ayni audits;
- gates settlement accept on audit `pass` / `warning`;
- hosts role-scoped Ayni chat endpoints (`/ayni/producer-chat`, `/ayni/association-chat`, `/ayni/buyer-chat`, `/ayni/guide-chat`);
- loads concatenated runtime documents via `loadAyniRoleDocuments(role)`.

### Web

Product routes live under `(fullscreen)` (landing, login, producer auth) and `(product)` (role dashboards). There is no Scaffold `/debug` or `/blockexplorer` UI. Floating Ayni chat is mounted per role in `AppShell`; highlight targets use `data-tour` anchors shared with the API catalogs.

---

## Ayni in the architecture (two faces)

**Ayni is one product brand with two runtime faces.** Confusing them is the most common architecture mistake.

| Face | Process | Purpose | Can move funds? |
| --- | --- | --- | --- |
| **Ayni Auditor** | `apps/ayni-worker` | Evidence OCR + deterministic compare + on-chain attestation | **No** |
| **Ayni Guide / role chat** | Inside `apps/api` | Explain rules, query tenant-scoped data, optionally spotlight UI | **No** (except opening an integrity dispute row in Postgres) |

```mermaid
flowchart TB
    subgraph Auditor["Ayni Auditor (worker)"]
        Q[BullMQ audit job]
        V[Vision extractors]
        D["@alpacto/domain math"]
        R[audit_runs / findings]
        A[submitAuditAttestation]
        Q --> V --> D --> R --> A
    end

    subgraph Chat["Ayni role chat (API)"]
        U[User message + JWT]
        S[System prompt = knowledge + dashboard-ui]
        T[Closed tool set per role]
        H[Optional uiActions → Driver.js]
        U --> S --> T
        T --> H
    end

    Insp[Inspector evidence] --> Q
    A --> Core[AlpactoCore]
    Web[Web chat UI] --> U
    H --> Web
```

### 1) Ayni Auditor (async worker)

Detailed ops: [Ayni](AYNI.md). Architecturally:

1. Inspector uploads evidence (`POST /evidence/upload` → MinIO) and submits weight + category.
2. API persists inspection and enqueues a BullMQ job.
3. Worker loads context, runs **required** vision (fixture or OpenAI — never skipped on the demo path).
4. `@alpacto/domain` calculates and compares (e.g. **1%** weight tolerance).
5. Worker writes `audit_runs` / `audit_findings` and a report hash.
6. If `onchain_lot_id` exists, ZeroDev session key submits `submitAuditAttestation` only (`AUDITOR_AGENT_ROLE`).
7. Lot status becomes reviewable (`ready_for_review` / `review_required`, etc.). Settlement accept is blocked unless latest audit is `pass` or `warning`.

#### Auditor closed tool set

| Tool | Purpose |
| --- | --- |
| `get_audit_context` | Load lot, inspection, pricing, evidence metadata |
| `extract_scale_evidence` | Vision OCR on scale photo (**required**) |
| `extract_classification_document` | Vision OCR on classification doc (**required**) |
| `calculate_settlement` | Deterministic integer math via `@alpacto/domain` |
| `compare_audit_values` | Declared vs observed |
| `create_audit_report` | Persist findings + report hash |
| `submit_audit_attestation` | Attestation UserOp only |

The LLM may only invoke these tools. Financial calculations are forbidden in the model layer.

### 2) Ayni role chat (synchronous, in API)

Chat is **not** the worker. It is a DeepSeek tool-calling loop inside Fastify, authenticated by JWT, rate-limited per user.

| Endpoint | Roles | Client |
| --- | --- | --- |
| `POST /ayni/producer-chat` | producer (admin for demos) | `AyniProducerChat` |
| `POST /ayni/association-chat` | association | `AyniAssociationChat` |
| `POST /ayni/buyer-chat` | buyer | `AyniBuyerChat` |
| `POST /ayni/guide-chat` | producer (+ admin) | Legacy Guía Q&A (no tools); product FAB uses `producer-chat` |

#### How chat builds its “brain”

```text
loadAyniRoleDocuments(role)
  = content/ayni/{role}/knowledge.md
  + content/ayni/{role}/dashboard-ui.md
```

| Document | What it teaches the model |
| --- | --- |
| `knowledge.md` | Language rules, product glossary, allowed/forbidden actions, integrity policy |
| `dashboard-ui.md` | **Exact** sidebar labels, routes, and form field lists (so the model does not invent screens) |

Index: `apps/api/content/ayni/README.md`. Loader: `apps/api/src/lib/ayni-knowledge.ts`.

System prompts also encode:

- **Where vs what**: `show_ui_location` only for location requests (“dónde / muéstrame”); conceptual questions (“qué es…”) get text only.
- **No crypto jargon** toward end users (prefer “cuenta de garantía”, “registro seguro”).
- **Tenant guardrails**: never other buyers / associations / admin secrets.

#### Role chat tool sets (data + UI)

**Producer** (`ayni-producer-tools.ts`):

| Tool | Purpose |
| --- | --- |
| `list_my_lots` / `get_my_lot` | Own lots only |
| `get_my_lot_settlement` | Settlement row from Postgres |
| `get_my_order_capacity` | Remaining capacity on orders the producer participates in |
| `get_my_ayni_findings` | Latest audit findings for own lot |
| `verify_lot_integrity` | Cross-check Postgres settlement vs on-chain lot (see below) |
| `open_integrity_dispute` | Open `data_mismatch` dispute after a confirmed mismatch |
| `show_ui_location` | Return a highlight `uiAction` for Driver.js |

**Association** (`ayni-association-tools.ts`): campaigns, orders, lots, disputes, settlements, Ayni findings, order capacity, `show_ui_location` — all scoped to association org membership.

**Buyer** (`ayni-buyer-tools.ts`): own orders, funding, order lots, campaign pricing, lot settlement (read-only), `show_ui_location`.

Chat tools **never** fund orders, accept settlement, register lots, or resolve disputes. Those remain HTTP + UI actions.

#### How chat “knows” the dashboard (no vision of the DOM)

Chat Ayni does **not** screenshot or browse the live React tree. Dashboard awareness is intentional and versioned:

```mermaid
flowchart LR
    MD[dashboard-ui.md per role]
    CAT["shared-schemas *-ui-targets.ts"]
    DOM["Web data-tour anchors"]
    TOOL[show_ui_location]
    API[Chat returns uiActions]
    DRV[Driver.js spotlight]

    MD --> Prompt[System prompt]
    CAT --> TOOL
    TOOL --> API
    API --> DRV
    CAT -. same ids .-> DOM
    DOM --> DRV
```

1. **Static map** — `dashboard-ui.md` lists menus, routes, and form fields (e.g. nueva campaña: Nombre, Asociación, Política, **Inicio**, **Fin**).
2. **Target catalog** — `@alpacto/shared-schemas` defines highlight ids, titles, descriptions, and optional `href` (`producer-ui-targets.ts`, `association-ui-targets.ts`, `buyer-ui-targets.ts`).
3. **DOM anchors** — the web app marks the same ids with `data-tour="…"` (sidebar + page headers/forms).
4. **Tool** — model calls `show_ui_location({ target })` when the user asks for location.
5. **Client** — `AyniGuideChat` closes the drawer, navigates if `href` differs, then `applyAyniUiHighlightAction` runs Driver.js on the anchor (with nav→page fallbacks).

Producer onboarding tour (Driver.js multi-step) is separate from chat V2 spotlights; both share the same `data-tour` vocabulary.

#### Integrity check (Postgres ↔ on-chain) — architecture

Only the **producer** chat exposes full integrity verification today:

| Layer | Location |
| --- | --- |
| Tool | `verify_lot_integrity` |
| Implementation | `apps/api/src/lib/verify-lot-integrity.ts` |
| On-chain read | `readLotOnchain` in `onchain-ids.ts` |
| Policy copy | `content/ayni/producer/knowledge.md` |

Behavior summary:

- Reads lot + settlement from **PostgreSQL**.
- If not settled / local demo payout / chain not configured → informational modes (no false “match” claims).
- If settled with real chain config → reads lot from **AlpactoCore** and diffs producer address, status, accepted version, quote hash, and USDC split fields.
- On confirmed mismatch → chat may call `open_integrity_dispute` (`reason_code = data_mismatch`) for the association Disputes UI.

Association/buyer chats can read settlement **from Postgres** (`get_*_settlement`) but do not run the cross-chain integrity tool.

---

## Product & chain lifecycle (architecture view)

This section maps **who does what** and **which store updates**. Signer matrices, ABIs, and env setup live in [Arbitrum](ARBITRUM.md). Auditor OCR/tools live in [Ayni](AYNI.md) (and the Ayni section above). Demo script: [Demo](DEMO.md).

### End-to-end spine

```mermaid
flowchart TD
    P[Buyer: pricing policy] --> C[Buyer: campaign]
    C --> O[Buyer: order]
    O --> F[Stripe → escrow on-chain]
    F --> R[Association: register lot]
    R --> Conf{Producer confirms?}
    Conf -->|yes| Insp[Inspector: weigh + evidence]
    Conf -->|decline| Disp[Association: disputes UI]
    Disp -->|fix / reassign| Conf
    Disp -->|cancel| X[Lot closed]
    Insp --> Aud[Ayni auditor worker]
    Aud -->|pass / warning| Dec[Producer: accept settlement]
    Aud -->|review_required| RW[Producer: request reweigh]
    RW --> Insp
    Dec --> Pay[settleLot splits / local demo payout]
```

Postgres tracks product UX status throughout; `AlpactoCore` tracks escrow, lot lifecycle, attestations, and settlement splits when the chain path is configured.

### 1) Commercial setup (buyer)

```mermaid
flowchart LR
    Pol["/buyer/pricing — policy"] --> Camp["/buyer/campaigns — campaign"]
    Camp --> Ord["/buyer/orders — order"]
```

- **Policy** = categories, prices, association fee, weight tolerance, FX demo.
- **Campaign** = association + policy + **start/end** window.
- **Order** = reference, target kg, budget estimate; funding is a separate step.

UI field maps for forms: `apps/api/content/ayni/buyer/dashboard-ui.md`.

### 2) Fund order (Stripe → escrow)

```mermaid
sequenceDiagram
    autonumber
    participant Buyer as Buyer UI / Kernel SA
    participant API as API
    participant Stripe as Stripe test
    participant Core as AlpactoCore

    Buyer->>API: Create order (Postgres)
    Buyer->>API: Start Checkout
    Stripe->>API: checkout.session.completed
    API->>API: Mark funding intent paid
    API->>Buyer: UserOp approve USDC + buyerFundOrder
    Buyer->>Core: Escrow USDC
    API->>API: Order funded / accepting_lots
```

Architectural split: **Stripe proves fiat intent**; **Kernel SA moves test USDC** into escrow. Chain call names and funding modules: [Arbitrum — on-chain flows](ARBITRUM.md#on-chain-flows--application-modules).

### 3) Register lot → producer confirm / dispute

```mermaid
flowchart TD
    Assoc[Association registers lot] --> PG[(Postgres lot pending confirm)]
    Assoc --> OC[registerLot on-chain when order is on-chain]
    PG --> Prod{Producer}
    Prod -->|confirm| Reg[Registered — ready to inspect]
    Prod -->|decline| D[Disputes queue]
    D --> A1[Correct + re-send]
    D --> A2[Reassign producer]
    D --> A3[Cancel lot if no inspection]
    A1 --> Prod
```

- Chat Ayni **does not** register lots or resolve disputes; association UI does.
- Integrity disputes (`data_mismatch`) from `verify_lot_integrity` also land in the same Disputes surface.

### 4) Inspection → audit → producer decision

```mermaid
flowchart TD
    Insp[Inspector: weight + category + evidence] --> MinIO[(MinIO)]
    Insp --> API[API persists inspection]
    API --> Q[BullMQ audit job]
    Q --> W[Ayni worker]
    W --> Res{Audit result}
    Res -->|pass / warning| Ready[Producer may accept settlement]
    Res -->|review_required / unreadable| Block[Settlement accept blocked]
    Block --> RW[Optional: request reweigh]
    RW --> Insp
```

Worker tools, vision modes, and attestation limits: [Ayni](AYNI.md) + section **Ayni Auditor** above. On-chain refs: `submitInspectionReference` then `submitAuditAttestation` ([Arbitrum](ARBITRUM.md)).

### 5) Reweigh (producer)

```mermaid
sequenceDiagram
    autonumber
    participant Prod as Producer UI session
    participant API as API
    participant Core as AlpactoCore

    Prod->>API: Request reweigh
    API->>API: Gate on lot status + audit state
    API->>Prod: UserOp requestReweighing
    Prod->>Core: requestReweighing
```

After this, the inspector weighs again and Ayni audits the new inspection version. Session policy allows only `requestReweighing` / `acceptSettlement` / `settleLot` for the producer key — details in [Arbitrum — ZeroDev / who signs](ARBITRUM.md#zerodev-on-arbitrum-sepolia).

### 6) Settlement accept

```mermaid
flowchart TD
    Gate{Latest audit pass or warning?} -->|no| Stop[API rejects accept]
    Gate -->|yes| Path{Chain configured?}
    Path -->|yes| Acc[acceptSettlement UserOp]
    Acc --> Set[settleLot — escrow splits]
    Path -->|local demo| Loc[DEMO_LOCAL_PAYOUT — Postgres only]
    Set --> Done[Lot settled]
    Loc --> Done
```

After capacity is fulfilled, buyers may `withdrawRemainder` for leftover escrow ([Arbitrum](ARBITRUM.md)).

### 7) Producer auth paths (architecture)

```mermaid
flowchart LR
    Seed[Demo Martina Kernel] --> Sess[Limited session / server path]
    Live[Google OTP ZeroDev or Passkey WebAuthn] --> Grant[API session-key grant]
    Grant --> Sess
    Sess --> Acts[reweigh · accept · settle]
```

- **Seed** path: predictable Kernel for Sepolia demos (`yarn seed:wallets`).
- **Live** path: ZeroDev wallet-react (Google / Email OTP) or Passkey WebAuthn, then session-key grant so the producer can act without a hot EOA in the browser for every call.
- Who signs what: [Arbitrum — Who signs what](ARBITRUM.md#who-signs-what).

### 8) Admin verification (demo)

`GET /admin/users` lists emails, roles, Kernel addresses, soft origin hint (`demo_seed` vs `live`), and on-chain USDC — for jury/ops verification, not day-to-day product flow. UI: `/admin/users`.

### 9) Chat UI highlight (V2)

Covered under **Ayni role chat** above; sequence diagram retained here for the lifecycle index:

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant Web as Web chat
    participant API as API Ayni chat
    participant LLM as DeepSeek
    participant DOM as data-tour anchors

    U->>Web: Location question
    Web->>API: POST /ayni/*-chat
    API->>LLM: system + tools + history
    LLM->>API: show_ui_location(target)
    API->>Web: reply + uiActions
    Web->>Web: close chat, navigate if needed
    Web->>DOM: Driver.js highlight
```

## Data ownership

| Data | Source of truth |
| --- | --- |
| Users, orgs, campaigns, pricing policies | PostgreSQL |
| Orders / lots UX status, audits, disputes | PostgreSQL |
| Evidence blobs | MinIO (`S3_BUCKET`) |
| Escrow balances, attestations, settlement splits | `AlpactoCore` on Arbitrum Sepolia |
| Kernel addresses for seed users | PostgreSQL `users.smart_account_address` (from `seed:wallets`) |
| Deployed ABI/address registry for admin | `apps/web/contracts/deployedContracts.ts` |
| Chat product copy + UI map | `apps/api/content/ayni/{role}/*.md` (runtime, Spanish) |
| Highlight target ids | `@alpacto/shared-schemas` + matching `data-tour` in web |

## Trust boundaries

- Browser is untrusted: only `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_ZERODEV_PROJECT_ID` are client-visible by design.
- `TREASURY_PRIVATE_KEY`, Stripe secrets, JWT secret, Ayni session material, and S3 keys stay in server env.
- Ayni auditor cannot move funds (call policy + `AUDITOR_AGENT_ROLE` attestation-only).
- Ayni chat cannot fund, settle, or register lots; integrity disputes are Postgres rows for association UI.
- Producer session keys are limited to `acceptSettlement`, `settleLot`, and `requestReweighing` on the core contract.
- Chat tools enforce role scope (producer owns lots; association owns org; buyer owns orders).
- Compose publishes Postgres/Redis/MinIO ports for MVP convenience — harden before public VPS exposure ([Security](SECURITY.md)).

## Related documents

- [Architecture (Spanish)](./arquitecture-espanish.md)
- [Getting Started](GETTING_STARTED.md)
- [Configuration](CONFIGURATION.md)
- [Arbitrum](ARBITRUM.md)
- [Ayni](AYNI.md) — auditor + guide (role chats)
- [Product evolution](PRODUCT_EVOLUTION.md) — feedback → onboarding → Ayni-assisted navigation
- [Operations](OPERATIONS.md)
- [Security](SECURITY.md)
- [Product specification](../ALPACTO_PRD.md)
- Runtime chat knowledge index: `apps/api/content/ayni/README.md`
