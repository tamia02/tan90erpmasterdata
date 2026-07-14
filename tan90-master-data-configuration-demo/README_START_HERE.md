# Tan90 Master Data & Configuration Control Center

This package is a complete standalone HTML/CSS/JavaScript demo for the **Master Data & Configuration** stage of the Tan90 ERP.

## What is included

- 30+ functional module screens in one responsive single-page application.
- Separate login pages for Super Admin, Master Data Manager, Plant User, and Auditor.
- Browser-local CRUD with create, edit, soft archive, restore, search, filters, sorting, pagination, CSV import, CSV export, approval, rejection, role permissions, settings, audit trail, and data-quality controls.
- Desktop sidebar, mobile drawer, mobile card views, compact buttons, detail pages for every record, confirmation dialogs, notifications, command palette, and local PWA shell.
- 3,000+ lines of meaningful HTML/CSS/JavaScript code.
- Seed data based on Tan90 locations, warehouses, vendors, chemicals, packaging items, temperature classes, machines, approvals and governance.

## Run locally

### Fastest method

Open `login-admin.html` in a browser and click **Direct Demo Login**.

Some browser features work better through a local server:

```bash
cd tan90-master-data-configuration-demo
python -m http.server 8000
```

Then open:

```text
http://127.0.0.1:8000/login-admin.html
```

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Super Admin | admin@tan90.demo | demo123 |
| Master Data Manager | masterdata@tan90.demo | demo123 |
| Plant User | plant@tan90.demo | demo123 |
| Auditor | auditor@tan90.demo | demo123 |

## Main screens

1. Enterprise Command Center
2. Approval Queue
3. Legal Entities
4. Business Units
5. Plants & Units
6. Locations & GST
7. Warehouses
8. Zones / Racks / Shelves / Bins
9. Item Categories
10. Item / SKU Master
11. Units of Measure
12. HSN & Tax Rules
13. Temperature Classes
14. Quality Parameters
15. Vendor Master
16. Vendor Contacts
17. Customer Master
18. Transporters
19. Machines & Equipment
20. Approval Workflows
21. Change Requests
22. Data Quality Center
23. Users
24. Roles
25. Permission Matrix
26. Number Series
27. SLA & Escalation
28. Document Rules
29. Notification Templates
30. API Connections
31. Import / Export Center
32. Audit Trail
33. System Settings

## Important production note

This is a complete frontend demo. Data is stored in browser `localStorage` so every screen and action can be demonstrated without a backend. The Laravel production implementation must move authentication, authorization, database writes, encrypted settings, GST verification, SMTP, file storage and audit enforcement to the server. A Codex implementation prompt is included under `docs/CODEX_LARAVEL_IMPLEMENTATION_PROMPT.md`.

## Resetting the demo

Use **Reset Demo** on the dashboard. It restores the packaged seed data.
