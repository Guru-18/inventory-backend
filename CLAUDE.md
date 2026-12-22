# CLAUDE.md – Site Inventory API (backend)

NestJS API of the site store program that replaces an Excel/VBA workbook (`InventoryProgram.xlsm`) used on
construction sites (Ramacivil). The web app is a separate repo, normally next to this one in `../frontend`.

**Start every session by reading `docs/PROGRESS.md`** (what's done, what's open, decisions, questions for the business).
- `docs/BUSINESS_RULES.md` rules
- `docs/ARCHITECTURE.md` the developer guide of both repositories: tech stack, architecture, pages and components, every API and SQL query, all work flows; update it when one of these changes
- `docs/LEGACY_MAP.md` every form/macro → module, and how to open the old VBA code (it is in the git history of the parent folder; the **reference for business behaviour**)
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
src/common/            calc/ (pure business maths + tests), auth/ (guards, @Roles, @CurrentUser), numbering, audit, text (norm),
                       document-lines (outdated-screen check for all documents), pagination (fetchPage)
src/database/          data-source.ts, entities.ts (register every entity here), migrations/, seed.ts
src/modules/<feature>/ <feature>.entity.ts, <feature>.dto.ts, <feature>.service.ts, <feature>.controller.ts, <feature>.module.ts
scripts/import-excel.ts  legacy import, one site at a time
test/                  API tests
```
- New module: copy `modules/receipts/` (header + lines document) or `modules/issues/` (document + stock check).
- New report: add a method to the fitting `modules/reports/*-reports.service.ts` returning `makeReport({ columns, rows })`, and a `case` in `runReport` of `reports.controller.ts`; screen, print and Excel export come from that shape.

## Rules that must not be broken
1. **Site scoping**: every transaction belongs to a site. Take `siteId` from the JWT (`@CurrentUser() user.siteId`), **never from the request body**. Role `USER` is locked to its own site at login.
2. **Roles** come from the legacy ribbon: use the groups in `common/auth/roles.ts` (`DATA_ENTRY`, `PURCHASE`, `REPORTS`, `ADMIN_ONLY`). ADMIN passes every check.
3. **Document numbers** (RV no, MON no, slip no, indent no) come from `NumberingService.next(em, siteId, type)` inside the same `ds.transaction(...)` that saves the document. Never `SELECT MAX()+1`.
4. **Stock is derived, never stored**: `StockService` / `MOVEMENTS_SQL` = receipts + returns − issues − material out. When you add a new movement table, add it to `MOVEMENTS_SQL`.
5. **Money/qty columns** use `QTY`, `MONEY`, `RATE`, `PCT` from `common/database/numeric.transformer.ts` (NUMERIC in Postgres, number in JS).
6. **Business maths lives in `common/calc/*.ts` as pure functions with a `.spec.ts`**, with a comment pointing to the VBA source (`legacy/vba/<file>:<line>`). `../frontend/src/lib/calc.ts` is a preview copy – change it too.
7. Master text values are normalised with `norm()` (trim, single spaces, UPPER-CASE) – the legacy data is very inconsistent.
8. Every create/update/delete of a document writes `AuditService.log(...)` in the same transaction.
9. Changing an entity ⇒ generate a migration. Never set `synchronize: true`.

## Conventions
- **Write for a beginner**: full words as names (`user`, `query`, not `u`, `q`), one step per line, long methods split into named steps (`build`, `buildLine`, `loadForUpdate`), `if` instead of nested `? :`, no clever one-liners. Format with Prettier (`.prettierrc.json`).
- DTOs: class-validator on every field; `ValidationPipe` runs with `whitelist + forbidNonWhitelisted`.
- Errors: throw Nest HTTP exceptions with a message a store keeper can understand (they appear in the UI as-is).
- Lists return `Page<T>` (`items, total, page, pageSize`) and accept `PageQuery` (`q, page, pageSize`) + `from/to`.
- Dates are `YYYY-MM-DD` strings (`date` columns). "Today" is the India date.

## Working with the legacy VBA (save tokens)
- Get a file with `git -C .. show a399e8c:legacy/vba/<file>` (see `docs/LEGACY_MAP.md`). Don't read whole `.frm` files. `grep -n` for the control or procedure name, then read ~60 lines around it.
- Excel sheet/column names in VBA SQL look like `[MRN$]`, `[Item_master$]`, `rs!COLUMN` – grep for those.

## Before finishing
1. `npm run lint`, `npm test`, and `npm run test:e2e` if an endpoint changed. Write or extend tests for any calculation.
2. Update `docs/PROGRESS.md`. If the API changed, change `../frontend` too (separate commit in that repo).
