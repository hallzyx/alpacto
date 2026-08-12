# Product evolution

How Alpacto moved from a settlement MVP to a product that hides both blockchain complexity and the complexity of learning the product itself.

## Journey

```text
Initial problem
    ↓
MVP (escrow, lots, audit, settlement)
    ↓
In-person demo / presentation with users
    ↓
Feedback: new users struggled to understand sections of the system
    ↓
Friction identified → producer onboarding tour (Driver.js)
    ↓
Same idea extended → Ayni chat as in-app guide (producer, association, buyer)
```

## Initial problem

Small producers need trust that agreement conditions cannot change unilaterally — without becoming crypto operators. The product thesis was Web 2.5 from day one: on-chain guarantees behind ordinary product UX (ZeroDev, sponsored gas, familiar language, amounts in soles).

## MVP

The first coherent slice shipped the settlement loop: buyer funds escrow, association registers lots, inspector submits evidence, Ayni auditor attests, producer accepts settlement. That proved the pact could be protected on-chain while the browser stayed Web2-shaped.

## Feedback and friction

During an in-person presentation of Alpacto, we received feedback that a new user could struggle to understand some sections of the system — even after crypto complexity was already hidden. Hiding the chain was not enough; the product itself still had a learning curve.

## Producer onboarding

We first added a guided **producer** onboarding tour (Driver.js multi-step, keyed to `data-tour` anchors). Association and buyer surfaces share the same `data-tour` vocabulary for Ayni spotlights, but only the producer role ships the automatic multi-step tour. Help was still largely static: a tour showed where things lived, but it did not respond to what the user was trying to do in the moment.

## Ayni as interface agent

We then extended that idea. Instead of limiting help to a fixed tour, we gave Ayni tools to interpret natural-language intent, stay scoped to the user’s role (producer, association, or buyer FAB chats), navigate to the right screen, and spotlight the relevant UI.

Example (association): “Ayni, ¿dónde registro un nuevo lote?” does not only answer with directions — it can take the user to **Registrar lote** and contextualize what they are looking at (`show_ui_location` → Driver.js).

Ayni remains one brand with two faces: the **auditor** (evidence, deterministic compare, attestation) and the **guide** (role chat, tenant-scoped tools, UI navigation). Details: [Ayni](AYNI.md) and [Architecture](ARCHITECTURE.md).

## Design thesis

**First we hid blockchain complexity. Then we reduced the complexity of learning Alpacto itself.**

That single decision connects Web 2.5, ZeroDev, producer onboarding, and Ayni’s in-app guidance. The feature set is not a pile of demos — it is iteration: build → feedback → learn → iterate.

## Related documents

- [README](../README.md) — Why Alpacto? and Web 2.5 framing
- [Ayni](AYNI.md) — Auditor + Guide
- [Architecture](ARCHITECTURE.md) — runtime faces, tools, UI spotlights
- [Product specification](../ALPACTO_PRD.md)
- [Technical decisions](../DECISIONS.md)
