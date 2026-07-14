# Tan90 Master Data & Configuration — Laravel module

Laravel port of the standalone HTML/CSS/JS demo in
`../tan90-master-data-configuration-demo`, built against
`docs/CODEX_LARAVEL_IMPLEMENTATION_PROMPT.md` in that folder. See
[`docs/INSTALL.md`](docs/INSTALL.md) to drop this into a real Laravel app and
[`docs/PHASE_2_SCOPE.md`](docs/PHASE_2_SCOPE.md) for exactly what's real
logic vs. a deliberate stub, and why.

**Not yet executed.** This machine has no PHP/Composer installed, so nothing
here has been run through `composer`, `artisan`, or the test suite — see
INSTALL.md step 4 onward before trusting it.

## Architecture

One generic `MasterDataController` + one set of Blade views serve every
entity via a config registry (`config/tan90_master_data.php`), the same
pattern the demo itself uses (`registry` object in `assets/js/app.js`) —
this is also what the Codex prompt's required route pattern
(`GET /tan90/master-data/{entity}`) implies. Business rules live in
services under `app/Services/Tan90/MasterData/`:

- `ApprovalService` — maker-checker with real multi-step routing: a record
  submitted under an active `tan90_approval_workflow` walks its ordered
  `tan90_approval_workflow_steps` one at a time (soft-gated by Tan90 Role
  name), finalizing `approval_status = 'approved'` only after the last step;
  entities with no matching workflow fall back to single-step approval.
  Also owns the `MasterChangeRequest` → `MasterChangeVersion` path for
  critical-field edits on already-approved records.
- `AuditLogger` — writes immutable rows to `tan90_master_audit_logs`,
  triggered automatically by the `IsMasterRecord`/`IsConfigRecord` model
  traits' create/update/archive/restore hooks.
- `PermissionService` — role capability checks backed by an editable
  `tan90_role_permission` matrix, plus plant/location data-scoping for
  Plant User-type roles.
- `DocumentRuleEnforcer` — blocks submission until every document a matching
  `tan90_document_rules` row marks mandatory has a real upload
  (`tan90_master_attachments`).
- `CheckSlaBreaches` (console command, scheduled hourly) — matches pending
  approvals/change-requests to a `tan90_sla_policies` row and fires a
  one-time warning/escalation audit entry + notification per threshold.
- `CsvImportService`, `ModuleSettingsService`, `GstVerificationService`,
  `NumberSeriesService`, `DataQualityScanner`, `NotificationDispatcher` —
  one focused service per special route (import, encrypted settings, GST
  check, auto-numbering, quality scan, notification send).

## Scope

All 33 domains required by the Codex prompt now have a table + model; 32
are registered as generic CRUD entities in `config/tan90_master_data.php`
(the governance tables — change requests, audit logs, settings, import
jobs, quality issues — have dedicated controllers instead, since their
write paths are governed rather than a plain form). Every capability named
in the module scope is real, working logic now — multi-step approval
routing, SLA-breach automation, and document-rule enforcement included. See
`docs/PHASE_2_SCOPE.md` for the remaining honest caveats (mainly: no live
third-party GST/Maps/Zoho credentials are wired in, and SLA policy matching
is a word-overlap heuristic rather than a hard foreign key, since the
underlying data is free text by design).

## Files added

- **Migrations** (45) under `database/migrations/2025_01_15_*`.
- **Models** (46) under `app/Models/Tan90/MasterData/`, sharing either an
  `IsMasterRecord` trait (soft delete, optimistic locking via `version`,
  automatic audit logging) or a lighter `IsConfigRecord` trait (hard-delete
  reference tables with no `deleted_at`/`version`/`approval_status`
  columns — number series, SLA policies, document rules, notification
  templates, integration connections, data quality rules, workflow steps).
  Plus `HasTan90Profile` for the host User model.
- **Services** (12) under `app/Services/Tan90/MasterData/`.
- **Controllers** (12) under `app/Http/Controllers/Tan90/MasterData/`.
- **Console command** (1): `tan90:check-sla-breaches`, scheduled hourly from
  `MasterDataServiceProvider::boot()` (no `routes/console.php` edit needed).
- **Policy** (1): `Tan90MasterDataPolicy`, registered against every entity
  model in `MasterDataServiceProvider::boot()`.
- **FormRequests** (2): Store/UpdateMasterDataRequest, rules built from the
  entity registry via `EntityValidator`; `StoreMasterDataRequest` also
  auto-fills a blank natural-key field from `NumberSeriesService`.
- **Job** (1): `ProcessMasterDataImport` for queued large CSV imports.
- **Provider** (1): `MasterDataServiceProvider` — the only wiring point.
- **Views** (15) under `resources/views/tan90/master-data/`, including a
  workflow-step progress panel and an attachments upload/list panel on the
  detail page.
- **Routes**: `routes/tan90_master_data.php`, matching the Codex prompt's
  required route pattern plus every special route (permission matrix, GST
  verify, integration-connection test, data-quality scan/resolve, approval
  queue, audit trail, import/export, settings, change requests, attachments).
- **Seeder**: `Tan90MasterDataSeeder`, porting `assets/js/seed-data.js` plus
  Phase 2 reference data — organization/product/vendor rows from the demo,
  plus HSN rules, temperature classes, quality parameters, customers,
  transporters, machines, a full warehouse zone→rack→shelf→bin chain,
  approval workflows + steps (with QC/Finance/Procurement roles so the
  seeded multi-step workflows are actually completable), number series, SLA
  policies, document rules, notification templates, integration
  connections, and the data-quality rule catalog the scanner depends on.
- **Factories** (8) for tests.
- **Tests** (9 files, ~34 cases) under `tests/Feature/Tan90/MasterData/`:
  CRUD + change-request routing, submit/approve/reject lifecycle, policy/
  plant-scope denial, audit immutability, settings encryption, CSV import
  preview/commit/idempotency, number-series auto-fill, data-quality scan/
  resolve, config-entity hard delete, multi-step workflow routing,
  document-rule submission blocking, and SLA breach escalation
  (including an idempotency check that a second scan doesn't re-escalate).

## Remaining before this can ship

1. Run everything in INSTALL.md — this was built without a PHP runtime, so
   treat it as an unverified first draft: expect small fixes on first
   `php artisan migrate` / `php artisan test`.
2. Add `HasTan90Profile` to your real `App\Models\User` (INSTALL.md step 3).
3. Run a scheduler (`php artisan schedule:work` in dev, a cron entry in
   production) for `tan90:check-sla-breaches` to actually fire.
4. Wire real GST provider / SMTP / integration credentials in Module
   Settings if you want the verification and notification services to do
   more than their structural/log-only defaults.
5. The remaining caveats in `docs/PHASE_2_SCOPE.md` (SLA policy matching
   heuristic, soft workflow-step role gating).
