# Ayni

**Ayni is one product brand with two runtime faces.** Confusing them is the most common documentation mistake.

| Face | Where it runs | Purpose | Can move funds? |
| --- | --- | --- | --- |
| **Ayni Auditor** | `apps/ayni-worker` (BullMQ) | Evidence OCR, deterministic compare, on-chain attestation | **No** |
| **Ayni Guide** | `apps/api` role chats | Natural-language help, tenant-scoped answers, in-app navigation | **No** (except opening an integrity dispute row in Postgres) |

First Alpacto hid blockchain complexity. Then Ayni’s guide face reduced the complexity of learning the product itself — same design thesis as [Product evolution](PRODUCT_EVOLUTION.md). Deep architecture (request flows, UI target catalogs): [Architecture](ARCHITECTURE.md).

Ayni **never moves funds** on either face.

---

## Ayni Auditor

Reviews inspection evidence, compares declared vs observed values with deterministic math, and submits an on-chain attestation when a lot is registered on `AlpactoCore`.

**Vision is required for the demo.** Every audit run must complete the scale / classification extraction step. That step uses either deterministic repo fixtures or live OpenAI OCR — it is never skipped.

### Capabilities

- Analyze inspection evidence (scale photo + classification document)
- Query audit context (lot, inspection, pricing, evidence metadata)
- Compare declared vs observed values (1% weight tolerance)
- Detect inconsistencies and persist findings
- Generate audit reports and on-chain attestations
- Operate under a closed tool set and session-key call policy

### Quick path

1. Configure `AYNI_*` session material (`yarn ayni:session`) and `ALPACTO_CONTRACT_ADDRESS`.
2. For the standard demo story, set `AYNI_USE_FIXTURE_VISION=true` (required mismatch path without OpenAI). For live OCR, set `false` and provide `OPENAI_API_KEY`.
3. Run `yarn ayni:dev` (or the `ayni` Compose service) alongside the API.
4. Inspector uploads evidence via `POST /evidence/upload` (API writes to MinIO) and submits the inspection — the API enqueues a BullMQ job.
5. Watch lot timeline / Ayni live modal for progress and result.

### Runtime

| Piece | Role |
| --- | --- |
| BullMQ queue | API enqueues; `apps/ayni-worker` consumes |
| DeepSeek | Tool-calling orchestrator (when not short-circuited) |
| Vision extractors | **Required** — scale + classification OCR (fixture or OpenAI) |
| `@alpacto/domain` | Integer settlement / comparison math |
| ZeroDev session | `submitAuditAttestation` UserOp only |

```mermaid
flowchart TD
    Insp[Inspector submits evidence] --> API[API enqueues audit]
    API --> Worker[Ayni worker]
    Worker --> Ctx[get_audit_context]
    Ctx --> OCR[Vision extractors]
    OCR --> Calc[calculate_settlement + compare]
    Calc --> Report[create_audit_report]
    Report --> Attest[submit_audit_attestation]
    Attest --> Core[AlpactoCore on Sepolia]
```

### Closed tool set

| Tool | Purpose |
| --- | --- |
| `get_audit_context` | Load lot, inspection, pricing, evidence metadata |
| `extract_scale_evidence` | Vision OCR on scale photo (**required**) |
| `extract_classification_document` | Vision OCR on classification doc (**required**) |
| `calculate_settlement` | Deterministic integer math via `@alpacto/domain` |
| `compare_audit_values` | Declared vs observed; **1%** weight tolerance |
| `create_audit_report` | Persist `audit_runs` / `audit_findings` + report hash |
| `submit_audit_attestation` | ZeroDev session UserOp (attestation only) |

The LLM may only invoke these tools. Financial calculations are forbidden in the model layer.

### Session key limits

- Material: `AYNI_SESSION_KEY`, `AYNI_SMART_ACCOUNT`, `AYNI_SERIALIZED_SESSION`
- Call policy: **only** `submitAuditAttestation` on `ALPACTO_CONTRACT_ADDRESS`
- No ETH or ERC-20 transfers
- Requires `AUDITOR_AGENT_ROLE` on the Ayni smart account

Revoke: `POST /admin/ayni/session-key/revoke` (optional `ADMIN_AYNI_REVOKE_PASSWORD` gate).

### Fixture vs live vision (both are vision)

| Mode | Env | Behavior |
| --- | --- | --- |
| Fixture (default demo) | `AYNI_USE_FIXTURE_VISION=true` | Repo fixtures (e.g. 42.5 kg declared vs 41.5 observed → `review_required`) |
| Live | `false` + `OPENAI_API_KEY` | Calls configured vision model |

Do **not** treat vision as optional for demos: without a completed extraction step the audit fails (`PIPELINE_FAILED`) and settlement stays blocked.

`yarn phase5` exercises the fixture mismatch path and settlement gate.

### Evidence storage

Inspector uploads use **`POST /evidence/upload`**: browser → API → MinIO over Docker DNS (`S3_ENDPOINT=http://minio:9000`). This avoids Cloudflare/CORS failures on the public MinIO hostname. Ayni later reads the same bucket keys via `GetObject`.

Legacy `POST /evidence/upload-url` (presigned PUT) remains for local setups without a reverse proxy, but the product UI uses the API upload path.

### Resume / reliability

The worker can resume attestation when a report hash / result already exists (avoids rewinding OCR on BullMQ retries). RPC uses Alchemy/primary with public Sepolia fallback. See `DECISIONS.md` and recent Ayni fixes for attest retry behavior.

### Settlement interaction

Producers (or ops roles in demos) call settlement accept on the API. The API rejects accept unless the latest audit result is `pass` or `warning`. `review_required` / `unreadable` block payout.

---

## Ayni Guide

Separate from the audit worker: role-scoped chat inside the product (UI label: **Ayni** / “asistente”). This is not “a chatbot with AI” — it is an interface agent that understands intent, knows the user’s role and context, and can guide them through Alpacto.

**Product FAB chats** mount for **producer, association, and buyer** only (not inspector or admin). Admin may call the same API routes for demos; inspector has no chat surface.

### Capabilities

- Understand natural-language intent (Spanish product copy for end users)
- Stay scoped to the authenticated role (producer, association, buyer)
- Answer product rules and “what am I looking at?” questions from runtime knowledge
- Query tenant-scoped data via a closed per-role tool set
- Navigate to a concrete screen and spotlight UI with Driver.js
- Explain what to do on that screen without inventing controls that do not exist

### Example

Association user: “Ayni, ¿dónde registro un nuevo lote?”

Ayni does not only reply with sidebar directions. It can call `show_ui_location` for `association-nav-register` / `association-register-page`, return a `uiAction`, close the chat drawer, navigate to `/association/lots/register` if needed, and run a Driver.js highlight — then contextualize the **Registrar lote** form.

**Producer onboarding** (automatic multi-step Driver.js tour) is separate from these chat spotlights; association/buyer use spotlights without that auto-tour. Both share the same `data-tour` vocabulary. See [Product evolution](PRODUCT_EVOLUTION.md).

### Endpoints and runtime knowledge

| Endpoint | Role | Notes |
| --- | --- | --- |
| `POST /ayni/producer-chat` | producer (+ admin) | Tools + optional `uiActions` (product FAB) |
| `POST /ayni/association-chat` | association (+ admin) | Tools + optional `uiActions` (product FAB) |
| `POST /ayni/buyer-chat` | buyer (+ admin) | Tools + optional `uiActions` (product FAB) |
| `POST /ayni/guide-chat` | producer (+ admin) | Legacy explanation-only chat for Guía content — **no tools / no `show_ui_location`**; current FAB uses `producer-chat` |

Runtime documents under `apps/api/content/ayni/{role}/`:

- `knowledge.md` — product rules / glossary (Spanish for end users)
- `dashboard-ui.md` — sidebar, routes, and exact form fields so Ayni does not invent UI

See `apps/api/content/ayni/README.md`. Highlight target ids live in `@alpacto/shared-schemas` (`*-ui-targets.ts`) and matching `data-tour` attributes in `apps/web`.

### Guide tools (summary)

Chat tools are **read / guide** oriented. They never fund orders, accept settlement, register lots, or resolve disputes — those remain HTTP + UI actions.

Shared pattern across roles includes `show_ui_location` (return a highlight `uiAction` for Driver.js). Producer tools also cover lot/settlement reads and integrity helpers (`verify_lot_integrity`, `open_integrity_dispute` as a Postgres row). Association and buyer tools are scoped to org membership or owned orders. Full catalogs: [Architecture — Ayni role chat](ARCHITECTURE.md#2-ayni-role-chat-synchronous-in-api).

### Guardrails

- **Where vs what**: call `show_ui_location` only for location requests (“dónde / muéstrame”); conceptual questions (“qué es…”) get text only.
- **No crypto jargon** toward end users (prefer “cuenta de garantía”, “registro seguro”).
- **Tenant isolation**: never other buyers’ / associations’ data, Stripe secrets, or admin panels.
- **No invented UI**: answers must match `dashboard-ui.md` and the target catalog.
- **No money movement** from chat tools.

---

## Related documents

- [Product evolution](PRODUCT_EVOLUTION.md)
- [Architecture](ARCHITECTURE.md) · [Arquitectura (ES)](arquitecture-espanish.md)
- [Security](SECURITY.md)
- [Arbitrum](ARBITRUM.md)
- [Demo](DEMO.md)
- [Testing](TESTING.md)
