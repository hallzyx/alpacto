# Ayni runtime knowledge (`apps/api/content/ayni`)

Spanish product copy loaded into Ayni role chats at runtime. **Not** English maintainer docs (`docs/`).

## Layout

```
content/ayni/
  README.md                 ← this file
  producer/
    knowledge.md            ← reglamento, glosario, FAQ, tools scope
    dashboard-ui.md         ← mapa del panel (sidebar, rutas, formularios)
  association/
    knowledge.md
    dashboard-ui.md
  buyer/
    knowledge.md
    dashboard-ui.md
```

| File | Purpose |
|------|---------|
| `knowledge.md` | Product rules, language, glossary, what Ayni can/cannot do |
| `dashboard-ui.md` | Exact UI map: nav items, routes, form fields — so Ayni does not invent screens |

The API concatenates both files per role (`knowledge` then `dashboard-ui`) via `loadAyniRoleDocuments`.

## Editing rules

1. Keep **dashboard-ui.md** in sync with the web app (`AppSidebar`, forms under `apps/web`).
2. Do not put tenant data or secrets here.
3. Prefer short field lists over prose when describing forms.
4. Highlight targets (`data-tour`) live in `@alpacto/shared-schemas` (`*-ui-targets.ts`); mirror those ids in `dashboard-ui.md` when you document a screen.
