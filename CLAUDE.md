# CLAUDE.md – Site Inventory API (backend)

NestJS API of the site store program that replaces an Excel/VBA workbook (`InventoryProgram.xlsm`) used on
construction sites (Ramacivil). The web app is a separate repo, normally next to this one in `../frontend`.

**Start every session by reading `docs/PROGRESS.md`** (what's done, what's open, decisions, questions for the business).
- `docs/BUSINESS_RULES.md` rules
- `../ARCHITECTURE.md` (and `.pdf`, in the folder above both repositories, not in git) the developer guide of both repositories: tech stack, architecture, pages and components, every API and SQL query, all work flows; update it when one of these changes
- `docs/LEGACY_MAP.md` every form/macro → module, and how to open the old VBA code (in the workbook in `D:\MRN project`; the **reference for business behaviour**)
- `deploy/DEPLOY.md` running it on a Windows server
- `../legacy/data/` real Excel data for the import, not in any repo: never commit it

## Stack
NestJS 11, TypeORM 0.3, PostgreSQL 16 or 17, JWT auth, class-validator DTOs, Jest.
PostgreSQL runs as a Windows service on :5432 (db/user `inventory`). Do not use Docker.

## Commands
```bash
npm run start:dev             # API on http://localhost:4000/api
npm test                      # unit tests (src/**/*.spec.ts)
npm run test:e2e              # API tests in their own schema (e2e_test) of the .env database; needs PostgreSQL running
npm run lint                  # tsc --noEmit (type check)
npm run build
npm run migration:generate    # after changing an entity -> src/database/migrations/<ts>-Migration.ts (rename it)
npm run migration:run
npm run seed                  # sites, lookups, admin/admin123
npm run import:excel -- --site "TREVOC GURUGRAM" --file-suffix "INVENTORY PROGRAM"   # legacy Excel -> DB
```

## Layout
```
src/
  main.ts  app.module.ts  app.controller.ts (health)  app.service.ts
  <feature>/             one folder per feature, singular name: receipt, issue, item, user ...
    dto/                   one class per file: create-<feature>.dto.ts, get-<feature>.dto.ts (list filters), <feature>-line.dto.ts
    entity/                one table per file: <feature>.entity.ts, <feature>-line.entity.ts
    <feature>.controller.ts  <feature>.service.ts  <feature>.module.ts
  auth/                  decorator/ (@Roles, @Public, @CurrentUser), dto/, guard/, strategy/
  audit/                 change log: AuditService (global) and its screen
  numbering/             document numbers: NumberingService (global)
  database/              data-source.ts, entities.ts (register every entity here), migrations/, seed.ts
  utils/
    calc/                  pure business maths + tests
    common/                constants/ (role-groups, lookup-categories), dto/ (PaginationDto), enum/ (UserRole, SupplierType), interfaces/ (AuthUser, PaginationResponse)
    database/              base.entity, column types, naming
    helpers/               text (norm), pagination (fetchPage), document-lines (outdated-screen check), slip-header ...
    interceptors/          db-exception.filter.ts (readable database errors)
scripts/import-excel.ts  legacy import, one site at a time
test/                    API tests
```
- New module: copy `src/receipt/` (header + lines document) or `src/issue/` (document + stock check).
- New report: add a method to the fitting `src/report/*-reports.service.ts` returning `makeReport({ columns, rows })`, and a `case` in `runReport` of `report.controller.ts`; screen, print and Excel export come from that shape.

## Rules that must not be broken
1. **Site scoping**: every transaction belongs to a site. Take `siteId` from the JWT (`@CurrentUser() user.siteId`), **never from the request body**. Role `USER` is locked to its own site at login.
2. **Roles** come from the legacy ribbon: use the groups in `utils/common/constants/role-groups.ts` (`DATA_ENTRY`, `PURCHASE`, `REPORTS`, `ADMIN_ONLY`). ADMIN passes every check.
3. **Document numbers** (RV no, MON no, slip no, indent no) come from `NumberingService.next(em, siteId, type)` inside the same `ds.transaction(...)` that saves the document. Never `SELECT MAX()+1`.
4. **Stock is derived, never stored**: `StockService` / `MOVEMENTS_SQL` = receipts + returns − issues − material out. When you add a new movement table, add it to `MOVEMENTS_SQL`.
5. **Money/qty columns** use `QTY`, `MONEY`, `RATE`, `PCT` from `utils/database/numeric.transformer.ts` (NUMERIC in Postgres, number in JS).
6. **Business maths lives in `utils/calc/*.ts` as pure functions with a `.spec.ts`**, with a comment pointing to the VBA source (`legacy/vba/<file>:<line>`). `../frontend/src/lib/calc.ts` is a preview copy – change it too.
7. Master text values are normalised with `norm()` (trim, single spaces, UPPER-CASE) – the legacy data is very inconsistent.
8. Every create/update/delete of a document writes `AuditService.log(...)` in the same transaction.
9. Changing an entity ⇒ generate a migration. Never set `synchronize: true`.

## Conventions
- **Write for a beginner**: full words as names (`user`, `query`, not `u`, `q`), one step per line, long methods split into named steps (`build`, `buildLine`, `loadForUpdate`), `if` instead of nested `? :`, no clever one-liners. Format with Prettier (`.prettierrc.json`).
- DTOs: class-validator on every field; `ValidationPipe` runs with `whitelist + forbidNonWhitelisted`.
- Errors: throw Nest HTTP exceptions with a message a store keeper can understand (they appear in the UI as-is).
- Lists return `PaginationResponse<T>` (`items, total, page, pageSize`) and accept `PaginationDto` (`q, page, pageSize`) + `from/to`.
- Dates are `YYYY-MM-DD` strings (`date` columns). "Today" is the India date.

## Working with the legacy VBA (save tokens)
- The code is in the workbook in `D:\MRN project` (see `docs/LEGACY_MAP.md`); export the module you need to a temp folder. Don't read whole `.frm` files. `grep -n` for the control or procedure name, then read ~60 lines around it.
- Excel sheet/column names in VBA SQL look like `[MRN$]`, `[Item_master$]`, `rs!COLUMN` – grep for those.

## Before finishing
1. `npm run lint`, `npm test`, and `npm run test:e2e` if an endpoint changed. Write or extend tests for any calculation.
2. Update `docs/PROGRESS.md`. If the API changed, change `../frontend` too (separate commit in that repo).
