# Master Data & Configuration Module Scope

## Purpose

The module creates a governed source of truth for every later Tan90 process. Procurement, gate inward, GRN, QC, inventory, production, finance and dispatch must consume approved master records instead of maintaining separate copies.

## Governance lifecycle

```text
Create Draft
  → Validate Mandatory Fields
  → Duplicate / GST / HSN / Relationship Checks
  → Submit for Approval
  → Maker-Checker Review
  → Approve and Publish
  → Effective Use by ERP Modules
  → Change Request for Critical Edits
  → Version and Audit History
```

## Key production rules

- Draft records are editable.
- Submitted records are locked for the requester until returned or approved.
- Approved critical fields cannot be overwritten directly.
- Critical changes create a new change request and effective-dated version.
- Delete is always soft archive.
- Legal entity, GST, UOM, HSN, SKU and warehouse mappings require maker-checker approval.
- Every create, edit, approval, rejection, archive, restore, import and export creates an immutable audit event.
- Plant users only see assigned entities and locations.
- Auditor is read-only.
- Secrets are encrypted server-side and never returned in clear text.
