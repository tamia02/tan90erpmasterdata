# Scope status

All 33 required domains from the Codex prompt now have a table + model, and
32 of them are registered as generic CRUD entities in
`config/tan90_master_data.php` (the 33rd, `item_uom_conversions`, is also
registered — 32 generic entities total once you count it in). The remaining
governance tables (`master_change_requests`/`versions`, `master_audit_logs`,
`module_settings`, `data_import_jobs`/`rows`, `data_quality_issues`) are
deliberately **not** generic CRUD — they have their own controllers because
their write paths are governed (change requests apply via
`ApprovalService::approveChangeRequest`, audit logs are insert-only, issues
are written by the scanner) rather than a plain create/edit form.

## What's real vs. what's a stub

Real, working logic — not just schema:

- Single-step maker-checker (submit/approve/reject) + critical-field change
  requests with effective-dated version snapshots.
- Immutable audit trail, auto-written by every model write.
- Plant/location data-scoping for Plant User-type roles, enforced in the
  policy and in list queries.
- Encrypted Module Settings (GST/Maps/SMTP secrets via `Crypt`), masked on
  screen.
- CSV import: upload → auto column-map → per-row validation → duplicate
  detection → commit (sync or queued above 200 rows) → rejected-rows export.
  Idempotent on `entity_type + file_hash`.
- Number series: a blank `code`/`sku`/etc. on create is auto-filled from a
  matching `tan90_number_series` pattern (`prepareForValidation()` on
  `StoreMasterDataRequest`).
- Data Quality scan: 4 concrete checks (vendor/location GSTIN missing or
  unverified, duplicate vendor GSTIN, item missing HSN) that upsert
  `tan90_data_quality_issues`, resolvable from the UI.
- GST verification: real structural (regex) check always; calls the
  configured provider endpoint only if `gst.enabled` is on and an endpoint +
  key are set, else degrades to "format valid, not live-verified."
- Integration connection test: a real HTTP GET against `base_url` when one's
  configured and the type looks reachable; otherwise marked `disabled`
  rather than faked healthy.
- Notification dispatch: renders a template's `{{placeholder}}` subject and
  sends via `Mail::raw()` to every user whose role holds the `approve`
  capability, triggered on submit and on critical-change-request submission.
  Defaults to the `log` mailer (seeded), so nothing is actually emailed until
  an operator configures SMTP in Module Settings.
- **Multi-step approval routing.** `submit()` matches the entity's title
  against an active `tan90_approval_workflow.module`; if one exists, the
  record is routed through its ordered `tan90_approval_workflow_steps`
  (`tan90_approval_progress` + `tan90_approval_step_decisions` track where it
  is). `approve()` only sets `approval_status = 'approved'` once every step
  has signed off, one at a time, in order. Each step is soft-gated to the
  Tan90 `Role` whose *name* matches the step's `step_role` — if no such role
  exists yet in this install, the gate is skipped rather than making the
  workflow permanently stuck (see `ApprovalService::stepRoleBlocksApprover`).
  The seeded `WF-ITEM-CREATE` / `WF-VENDOR-ONBOARD` workflows are fully
  completable out of the box because the seeder now also provisions QC /
  Finance / Procurement roles.
- **SLA breach automation.** `php artisan tan90:check-sla-breaches`
  (registered hourly via `MasterDataServiceProvider::boot()`'s injected
  `Schedule`, so no edit to `routes/console.php` was needed) walks every
  pending `tan90_approval_progress` row and pending/review
  `tan90_master_change_requests`, matches each to a `tan90_sla_policies` row
  by word-overlap on `applies_to`, and fires a one-time `SLA_WARNING` /
  `SLA_ESCALATE` audit entry + `NotificationDispatcher::sendToRole()` email
  per threshold crossed. Requires the host app's scheduler to actually run
  (`php artisan schedule:work` in dev, a cron entry in production) - see
  INSTALL.md.
- **Document rule enforcement.** `tan90_master_attachments` is a real
  upload/list/delete feature on every record's detail page.
  `DocumentRuleEnforcer` blocks `submit()` (a 422 redirect listing what's
  missing) until every label in the matching `tan90_document_rules.mandatory`
  list has an uploaded attachment. Files are stored on the `local` disk,
  never publicly exposed.

Still a deliberate stub / left for a real follow-up:

- **Live GST/Maps/Zoho calls.** The extension points exist
  (`GstVerificationService`, `ModuleSettingsService`, the integration-test
  route) but no real credentials or provider-specific request/response
  shapes are wired in — you're expected to fill those in once you have an
  actual account with each provider.
- **SLA policy matching is a heuristic, not a hard mapping.** `applies_to` is
  free text (matching the demo's data shape), so `CheckSlaBreaches` matches
  it to an entity by shared significant words rather than a real foreign key.
  Good enough for the seeded policies; a real deployment should probably add
  an explicit `entity_slug` column to `tan90_sla_policies` instead.
- **Workflow step role gating is soft, not a hard requirement.** If nobody
  has been assigned a Tan90 Role matching a step's `step_role` yet, any
  approver can act on that step - intentional (an un-provisioned role
  shouldn't permanently block a workflow), but worth tightening once real
  roles/assignments exist for every step.

## Why adding one more domain is still cheap

The module stayed registry-driven throughout Phase 2: every new domain above
was one migration (copy a similar existing one), one model (use
`IsMasterRecord` if the table has `deleted_at`, `IsConfigRecord` if it's a
hard-delete reference table), and one array entry in
`config/tan90_master_data.php`. No new controller or Blade view was needed
for any of the 18 Phase 2 domains — the same generic `MasterDataController`
and view set from Phase 1 picked all of them up automatically.
