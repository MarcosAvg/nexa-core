# Action-driven tickets Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make ticket creation happen from the in-place action forms: a server action endpoint runs directly for accounts with the module capability and creates a ticket for accounts with `tickets.create` only.

**Architecture:** Dual-mode action endpoints return `{ result: 'direct', ... }` or `{ result: 'ticket', ticket }`. The server validates per-ticket `requestData` strictly, requires `tickets.attend` plus the module capability for attending/resolving, and scopes creation tickets by their requested personnel location. Direct-only operations keep their capability checks and delete the manual `POST /api/tickets` creation path.

**Tech Stack:** Fastify 5, Zod 4, Drizzle/PostgreSQL, React 19, TanStack Query/Router, Vitest + PostgreSQL, Playwright.

## Global Constraints

- Code, tables and columns in English; interface and docs in Spanish es-MX.
- Keep files <=300 lines, functions <=60 lines, components <=150 lines, no `any`.
- Never weaken existing tests/lint/type rules; every changed rule gets positive and negative permission tests.
- No database migration needed; existing tickets/request_data/inventory_actions schema is used.
- Update docs in the same change; add an ADR for the action-driven ticket decision.

## Review Focus

- A manager with target out of scope must get 404, never silently fall back to creating a ticket.
- A ticket requester without view capability can still cancel/see own request only where allowed; attendees need module capability for every transition and resolution.
- Unknown `requestData` fields are rejected so a ticket cannot smuggle restricted media/access edits.
- Replacement requests validate the requested old media belongs to the target person and same-type/available replacement at resolution; failure report only creates a ticket.
- Restricted actions (media edit/retire, assignments, delivery, return, responsivas, access profile, catalogs, users/roles, audit) stay 403 without their capability.

---

### Task 1: Ticket rules, request validation and scope

**Files:**
- Modify: `apps/server/src/tickets/repository.ts`, `transitions.ts`, `tickets.ts`, `interactions.ts`, `options.ts`, `schemas.ts`, `detail.ts`
- Test: `apps/server/test/db/ticket-workflow.test.ts`, new permission tests

Steps: add ticket type→module capability map; require it for start/pause/resume/reject/resolve/resolve-context; strict requestData parsers per type; scope creation tickets by requestData location/org unit; restrict comments/attachments to requester or attendees with module capability+scope; keep requester cancel. Run relevant DB tests.

### Task 2: Dual-mode server endpoints

**Files:**
- Modify: `apps/server/src/personnel/routes.ts`, `apps/server/src/media/routes.ts`, `apps/server/src/media/schemas.ts`
- Test: `apps/server/test/db/*.test.ts`, `api-helpers.ts`, `api-domain-helpers.ts`

Steps: make `POST /api/personnel`, `PATCH /api/personnel/:id`, `block`, `terminate`, `replace-media` return direct for module capability or ticket for `tickets.create`; add `POST /api/access-media/:id/failure-report`; remove `POST /api/tickets`; update test helpers; add positive/negative tests for both branches, 403/404, requestData strictness and resolution capability. Run `pnpm test:db`.

### Task 3: Restriction hardening

**Files:**
- Modify: `apps/server/src/media/assignment-actions.ts`, `assignments.ts`
- Test: DB permission tests

Steps: require scope over both media and person for program/deliver/return/retire assignment; verify direct-only restricted routes remain 403 without capability; ensure failure/replacement resolution only executes repair/replacement. Run `pnpm test:db`.

### Task 4: Web action results and in-place personnel forms

**Files:**
- Modify: `apps/web/src/features/personnel/api/personnel-api.ts`, `components/personnel-form.tsx`, `personnel-detail-page.tsx`, `personnel-page.tsx`, `personnel-panel-view.tsx`, `person-access-card.tsx`
- Modify: `apps/web/src/features/tickets/*`, `lib/query-keys.ts` if needed
- Test: web unit tests for result parsing and visible actions

Steps: parse `{result:'direct'|'ticket'}` in action APIs; show personnel create/edit/block/terminate actions with `personnel.manage` or `tickets.create`; hide unblock/reactivate/access edit without `personnel.manage`; toast/link ticket outcome; remove manual create dialog/button and `?create=` deep links; update test fixtures. Run `pnpm --filter @nexa/web test:unit` and typecheck.

### Task 5: Media failure report and replacement flow

**Files:**
- Modify: `apps/web/src/features/media/api/media-api.ts`, components `media-detail-page.tsx`, `media-detail-views.tsx`, `replace-media-dialog.tsx`, `person-media-panel.tsx`, `use-person-media-replace.ts`, `use-media-replace-action.ts`
- Add: failure-report dialog/component
- Test: web unit tests for action visibility/outcome

Steps: add “Reportar falla” with description dialog; make Reponer call same endpoint for both modes and show ticket toast; hide media edit/retire/assign/deliver/return/responsiva unless capability; remove navigation to `/tiquets?create=...`. Run web unit/typecheck.

### Task 6: Documentation and full verification

**Files:**
- Modify: `docs/concepts/negocio.md`, `docs/reference/permisos.md`, `docs/concepts/datos.md`
- Add: `docs/decisions/0019-acciones-generan-tiquets.md`, update `docs/decisions/README.md`

Steps: document server-decided direct/ticket endpoints, resolution capability rule and restricted actions; update limitations if needed; run `pnpm check`; report real output; commit.
