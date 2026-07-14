# QA Checklist

## Login and access

- [ ] Each role login page opens independently.
- [ ] Direct Demo Login redirects to the dashboard.
- [ ] Plant User cannot create, edit, archive or approve.
- [ ] Auditor remains read-only and can export.
- [ ] Super Admin can open System Settings and Permission Matrix.

## Responsive UI

- [ ] Desktop sidebar remains fixed and scrollable.
- [ ] Mobile sidebar opens and closes correctly.
- [ ] Mobile list pages use cards instead of wide tables.
- [ ] Buttons are compact on desktop and at least 42px high on mobile.
- [ ] Every row or card opens its detail page.
- [ ] Modal forms fit within mobile viewport.

## CRUD and governance

- [ ] Create a new SKU.
- [ ] Edit a draft SKU.
- [ ] Archive and restore a record.
- [ ] Submit / approve / reject a pending record.
- [ ] Audit log is created for every action.
- [ ] Search, status filter, approval filter, sorting and pagination work.
- [ ] Bulk selection and export work.

## Special functions

- [ ] Permission Matrix toggles save for Super Admin.
- [ ] Data Quality Scan creates or reconfirms issues.
- [ ] Resolve Data Quality Issue updates status.
- [ ] CSV import previews rows and adds an import-history entry.
- [ ] CSV export downloads a valid file.
- [ ] GST verification degrades to pending when no API is configured.
- [ ] Settings save and mask secret values.
- [ ] Command Palette opens with Ctrl/Cmd + K.
- [ ] Reset Demo restores seed records.

## Production conversion

- [ ] Replace localStorage with Laravel repositories and DB transactions.
- [ ] Enforce policies server-side.
- [ ] Implement immutable audit DB writes.
- [ ] Encrypt secrets with Laravel Crypt.
- [ ] Add queues for imports, notifications and external API tests.
- [ ] Add automated feature and browser tests.
