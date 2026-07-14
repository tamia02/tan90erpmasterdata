# Codex Prompt — Convert Demo to Laravel Production Module

```text
Laravel root:
D:\tan90\erp-app

Reference frontend demo:
tan90-master-data-configuration-demo

Goal:
Convert the standalone Tan90 Master Data & Configuration demo into a production-ready Laravel module. Preserve the UI information architecture and behavior, but move all business rules, authentication, authorization, validation, audit, imports, settings encryption and API calls to Laravel.

Read only:
1. README_START_HERE.md
2. docs/MODULE_SCOPE.md
3. docs/QA_CHECKLIST.md
4. assets/js/seed-data.js
5. assets/js/app.js
6. assets/css/app.css

Do not scan the entire repository.
Do not modify composer.json, composer.lock, bootstrap/app.php, config/app.php or unrelated modules unless an exact runtime error requires it.

Module paths:
routes/tan90_master_data.php
app/Http/Controllers/Tan90/MasterData
app/Models/Tan90/MasterData
app/Services/Tan90/MasterData
app/Policies/Tan90/MasterData
app/Jobs/Tan90/MasterData
app/Mail/Tan90/MasterData
database/migrations/*tan90_master*
database/seeders/Tan90MasterDataSeeder.php
resources/views/tan90/master-data
public/tan90-master-data

Required domains:
- legal_entities
- business_units
- plants
- locations
- location_gst_registrations
- warehouses
- warehouse_zones
- racks
- shelves
- bins
- item_categories
- items
- item_uom_conversions
- uoms
- hsn_tax_rules
- temperature_classes
- quality_parameters
- vendors
- vendor_contacts
- customers
- transporters
- machines
- approval_workflows
- approval_workflow_steps
- master_change_requests
- master_change_versions
- users and role mappings
- roles and permissions
- number_series
- sla_policies
- document_rules
- notification_templates
- integration_connections
- data_import_jobs
- data_import_rows
- data_quality_rules
- data_quality_issues
- master_audit_logs
- module_settings

Business rules:
- Use soft deletes for all master entities.
- Approved critical records are not edited directly. Create change request/version.
- Use maker-checker approvals for legal entity, GST, item, UOM, HSN, warehouse and vendor critical fields.
- Audit create, edit, submit, approve, reject, archive, restore, import, export and permission changes.
- Scope plant users to assigned entities/plants/locations.
- Auditor is read-only.
- Use DB transactions for create/update/approve/import actions.
- Use unique indexes for codes and natural keys.
- Use optimistic locking/version column on critical masters.
- Use FormRequest validation and Policies for every write action.
- Encrypt GST, Maps, SMTP and API credentials using Laravel Crypt.
- Never log secrets.

UI requirements:
- Reuse the demo layout: compact desktop sidebar, mobile drawer, topbar, command palette, KPI cards, responsive tables, mobile cards, detail pages, modal forms, compact desktop buttons, touch-safe mobile controls.
- Every row/card opens a dedicated detail route.
- Provide create/edit/archive/restore where allowed.
- Provide filters, sorting, pagination, CSV export and import.
- Keep immutable audit page read-only.

Required route pattern:
GET    /tan90/master-data/{entity}
GET    /tan90/master-data/{entity}/create
POST   /tan90/master-data/{entity}
GET    /tan90/master-data/{entity}/{id}
GET    /tan90/master-data/{entity}/{id}/edit
PUT    /tan90/master-data/{entity}/{id}
DELETE /tan90/master-data/{entity}/{id}
POST   /tan90/master-data/{entity}/{id}/restore
POST   /tan90/master-data/{entity}/{id}/submit
POST   /tan90/master-data/{entity}/{id}/approve
POST   /tan90/master-data/{entity}/{id}/reject
GET    /tan90/master-data/{entity}/export
POST   /tan90/master-data/import

Special routes:
GET/POST permission matrix
GET/POST module settings
POST GST verification
POST API connection test
POST data-quality scan
GET approval queue
GET audit trail

Import behavior:
- Upload CSV privately.
- Preview first 20 rows.
- Map columns.
- Validate each row.
- Store row-level errors.
- Detect duplicates.
- Queue large imports.
- Allow rejected-row CSV export.
- Make import idempotent using file hash + entity + source row key.

Production tests:
- Feature tests for every CRUD and approval action.
- Policy tests for each role.
- Import validation tests.
- Duplicate and unique-index tests.
- Settings encryption tests.
- Audit immutability tests.
- Responsive browser smoke tests for dashboard, list, detail, create and settings.

Commands:
php artisan optimize:clear
php artisan migrate
php artisan db:seed --class=Database\\Seeders\\Tan90MasterDataSeeder
php artisan route:list | findstr master-data
php artisan test --filter=Tan90MasterData

Final response:
1. Files added/changed
2. Migrations created
3. Routes added
4. Policies and permissions implemented
5. Seed counts
6. Tests run and result
7. Remaining server integration items
```
