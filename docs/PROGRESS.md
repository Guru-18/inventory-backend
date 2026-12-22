# Progress – API

_Last updated: 22-12-2026. All modules are built; waiting for answers from the business, then go-live._
Screens: `docs/PROGRESS.md` in the `frontend` repo.

## Done
- **Foundation**: tables and migrations, login with site, roles, document numbers, change log, seed, Excel import.
- **Documents**: MRN, issues, issue returns, material out, rentals, indents, purchase orders with revisions and cancel.
- **Stock and reports**: stock as on a date, item ledger, stock of all sites, dashboard, 12 reports, each also as Excel.
- **Administration**: items, suppliers, sites, users, lists, contractors, staff, vehicles, change log, scanned bills, change password.
- **Server setup** in `deploy/`: start with Windows, HTTPS, nightly backup. The backup script ran for real; `install-tasks.ps1`, HTTPS and a restore are not tried yet.
- **Easier code**: rewritten for readability only. Old and new gave the same answers to 1,025 read and 3,266 write requests, and the same tables.
- **Tests**: 41 unit tests, 19 API tests.

## To do
- [ ] Get `itemmaster.xlsx` and import it (question 1). The importer is ready.
- [ ] Get `purchase_orders.xlsx`. The importer for it is not written; the layout has to be seen first.
- [ ] Check the rent report against a real one from the old program (none available; the test figures are our own).
- [ ] Go-live per site: [deploy/DEPLOY.md](../deploy/DEPLOY.md), step 7.
- [ ] Optional: read supplier invoices by OCR (`UserForm1.frm`).

Known limits (failed logins, indexes, scans that stay behind): [ARCHITECTURE.md, 1.7](ARCHITECTURE.md#17-known-limits).

## Good to know
- **Local database**: PostgreSQL 17 as a Windows service on :5432, no Docker. Data of TREVOC GURUGRAM is imported, without the item master.
- **An edit keeps what was not changed.** Many old amounts, tax splits and units do not match what we would calculate (`sameLineInputs`). All 4,619 imported MRNs and 4,745 slips, re-saved unchanged on a copy, came back identical.
- Line ids change on every save, so an edit from an outdated screen gets 409.
- An item may repeat on an MRN at a different rate (`mrnLineKey`). Same item and same rate is blocked, except repeats that an imported MRN already has.
- 4,560 imported slips have no area. A slip that never had one can still be saved without it.
- Use `auditSnapshot` for the "before" of the change log in new modules.
- The detailed contractor report does not fix the order of several lines of one slip.

## Result of the first import (TREVOC GURUGRAM)
4,619 MRNs / 8,972 lines, 4,745 issue slips / 8,678 lines, 4 MON, 4 returns, 305 rental rows, 12 indents, staff, contractors, vehicles; about 25 s.
Running it again skips documents that exist. Compared with Excel: cement RAW1000102 received 807, issued 1,081, the same.

## Decisions
- D1 ORM is **TypeORM** (pure JS, migrations from entities). Prisma was the first choice but its engine binaries could not be downloaded in the build sandbox; switching is possible but not necessary.
- D2 One database for all sites; every transaction row has `site_id`. Replaces folder-per-site on a network share.
- D3 Issuing more than the stock balance is **allowed with a warning** (same as VBA). Change to blocking in `IssuesService.stockWarnings` if wanted.
- D4 Stock is computed from movements (no stock table). Add a materialised view later only if reports get slow.
- D5 Licence / registry / disk-serial checks are dropped.
- D6 Issue slip numbers stay manual (paper slips), auto-numbered only if left blank. MRN/MON numbers are automatic.
- D7 PO numbers run across all sites and order types (`PO-2026-001`, `WO-2026-002`), automatic unless a number is typed.
- D8 A deactivated user, or one whose role changed, is logged out at once (checked on every request).

## Open questions for the business (answer before go-live)
1. **itemmaster.xlsx was not in the upload.** It holds Item_master, Suppliers, SITES, userinfo, Variables.
   Without it the import created 2,796 items (1,603 with generated `LEGACY-…` codes because the row had no
   item code) with **GST 0%**, and 161 suppliers without type/address. Get the file and run
   `npm run import:excel -- --site "<SITE>" --file-suffix "<SUFFIX>" --itemmaster ../legacy/data/itemmaster.xlsx`
   **on a fresh database before** the transaction import, so real codes, GST rates and supplier types are used.
2. **purchase_orders.xlsx** (shared `PURCHASE` folder) was not in the upload – PO import not written yet.
3. **Site state codes** in `src/database/seed.ts` are guesses (Haryana 06, Gujarat 24, J&K 01, Delhi 07). They decide CGST/SGST vs IGST.
4. Unit conversion direction (`conversion1` / `conversion2`) – confirm with an example item.
5. Issue more than stock: keep "warn only" (legacy behaviour) or block? (decision D3). 243 items currently show a negative balance in the imported TREVOC data.
6. Which site do the files `*_INVENTORY PROGRAM.xlsx` belong to? Imported as **TREVOC GURUGRAM** (most rows say so).
7. Chargeable issues: is GST charged on the handling charge too? Now it is not (amount + GST + handling). The VBA had no fields for this and the imported data has no rates.
8. Should a site USER be limited when editing issue slips? The VBA had no limits there, so there are none now.
9. Chargeable returns: is the contractor credited for the accepted qty (as now) at the issue rate, with GST?
10. The 4 imported returns (slips 11, 12, 13, 22: requested by ABC/BB, contractor AAA) look like test entries. Delete them? They add 1 unit each to stock.
11. Monthly stock values ignore the discount, as in the VBA. Keep, or value at the discounted rate?
12. The PO is headed RAMACIVIL INDIA CONSTRUCTION PVT LTD but signed "For Ramacivil India Infracon", as in the VBA. Which name is right? (web app: `src/lib/company.ts`)
13. The general terms printed on POs, payment and freight terms were in the missing Excel files. Enter them under Admin > Lists.
14. Last used PO number? Type the next one on the first new PO; numbering continues from there.
15. No rental entry has a rent, so the rent report shows 0. Enter the rent per month on the rental entries.
16. 8 imported indents use item codes that are not in the item master (they come with itemmaster.xlsx).
17. Please supply a printed MRN / issue slip / MON / PO and a rental report from the old program, to compare with ours.

## Data issues found by the import (legacy data, not bugs)
- 16 issue rows had slip no 0/blank → imported as slips 900000001–900000016 (reserved range), e.g. cement to RML HOSPITAL.
- Typo-looking slip numbers: 123234324 (ignored by the counter), 50620, 112233, 121212 (counter is now 121212 – after confirming, fix with `UPDATE document_counter SET last_no = <real last slip> WHERE doc_type='ISSUE' AND site_id = …`).
- 2 MRNs (3828, 3830) and 2 issue slips (5254, 5044) have no valid date → skipped; fix in Excel and re-import, or enter manually.
- 3 MRN numbers and 13 issue slip numbers have rows on different dates (first date used).
- Lookup values are inconsistent ("FREE  ISSUE" vs "FREE ISSUE", "CHARGABLE", "Nos"/"NOS") – normalised on import.
