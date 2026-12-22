# Legacy map: VBA → new app

The VBA code is no longer in a folder; it is in the git history of the parent folder (last commit that has it: `a399e8c`):
```bash
git -C .. ls-tree --name-only a399e8c legacy/vba/          # list
git -C .. show a399e8c:legacy/vba/Issueform.frm            # one file; legacy/ribbon-customUI14.xml is the ribbon
```
Comments such as `legacy/vba/ReceiptForm.frm:1655` in the code mean a line in these files. The old Excel files stay in `../legacy/data` for the import.
**UI** paths are screens of the `frontend` repo.

Status: ✅ done · 🟡 partly done (backend or UI only) · ⬜ not started · ❌ dropped (not needed in a web app)

## Data files (Excel on the shared drive → PostgreSQL tables)

The VBA kept one folder per site on a network share (`config.txt`: `SITE=<name>,\\PC\shared\`) and one
workbook per document type per site. All of that becomes **one database**, with a `site_id` column on every transaction.

| Legacy file / sheet | New table(s) | Status |
|---|---|---|
| `itemmaster.xlsx` [Item_master$] | `item` | 🟡 file not supplied yet, see [PROGRESS](PROGRESS.md) |
| `itemmaster.xlsx` [Suppliers$] | `supplier` | 🟡 file not supplied yet |
| `itemmaster.xlsx` [SITES$] + `config.txt` | `site` | ✅ seeded from config.txt |
| `itemmaster.xlsx` [userinfo$] (plain-text passwords) | `app_user` (bcrypt) | ✅ |
| `itemmaster.xlsx` [Variables$] (drop-down lists, towers) | `lookup` (category, site_id) | ✅ |
| `MRN_<SITE>.xlsx` [MRN$] (flat, one row per line) | `receipt` + `receipt_line` | ✅ |
| `MON_<SITE>.xlsx` [MON$] | `material_out` + `material_out_line` | ✅ |
| `ISSUES_<SITE>.xlsx` [issues$] | `issue` + `issue_line` | ✅ |
| `ISSUE_RETURN_<SITE>.xlsx` [IssueReturn$] | `issue_return` + `issue_return_line` | ✅ |
| `STAFF_PC_name_<SITE>.xlsx` [STAFF$] [PCNAME$] [VehicleDetails$] | `staff`, `contractor`, `vehicle` | ✅ |
| `Hire Scaffoldings_<SITE>.xlsx` [Hire Shuttering$] | `rental_transaction` | ✅ |
| `INDENT_<SITE>.xlsx` [IndentData$] | `indent` + `indent_line` | ✅ |
| `PURCHASE\purchase_orders.xlsx` [PurchaseOrders$] [ITEM_DETAILS$] [TERMS_CONDITIONS$] [PO_RevisionHistory] | `purchase_order`, `purchase_order_item`, `purchase_order_revision` | ✅ screens; ⬜ import of the old file |
| `MRN_PDF_<SITE>.xlsx` / `MON_PDF_<SITE>.xlsx` [PDFMap$] | `attachment` | ✅ (old PDFs not imported) |
| Hidden [Log] sheet, `clsControlWatcher`, `SaveWithChangeLog` | `audit_log` | ✅ |
| `clsLock.cls` lock files, `SELECT MAX(no)+1` | DB transactions + `document_counter` | ✅ |
| `MRN_Log.txt`, `DownloadLog.txt` (file sync logs) | not needed | ❌ |

## Ribbon (customUI14.xml) → screens

| Ribbon group / button | VBA | Roles | Backend | UI |
|---|---|---|---|---|
| Receipt (MRN) › New MRN | `ReceiptForm.frm` | USER, ADMIN | ✅ `POST /receipts` | ✅ `/receipts/new` |
| Receipt (MRN) › Edit MRN | `ReceiptForm.frm` (edit mode) | USER, ADMIN | ✅ `PUT /receipts/:rvNo` | ✅ `/receipts/[rvNo]/edit` |
| Material Out (MON) › New / Edit | `MaterialOutForm.frm` | USER, ADMIN | ✅ `/material-out` | ✅ `/material-out` |
| Issue › New / Edit | `Issueform.frm` | USER, ADMIN | ✅ `POST/PUT /issues` | ✅ `/issues/new`, `/issues/[slipNo]`, `/issues/[slipNo]/edit` |
| Return › New / Edit | `Returnform.frm` | USER, ADMIN | ✅ `POST/PUT /issue-returns` | ✅ `/issue-returns` |
| Indent › Indent, PrintIndent | `INDENTFORM.frm`, `PRINTINDENT.frm` | all | ✅ `/indents` | ✅ `/indents` (with print) |
| Rentals › Data Entry | `RentalDataEntry.frm` | USER, ADMIN | ✅ `/rentals` | ✅ `/rentals` |
| Rentals › Partywise Rental | `RentalPartywise.frm` | USER, ADMIN | ✅ `/reports/rent` | ✅ `/reports/rent` |
| Rentals › Rental as on Site | `TotalREntalDetails.frm` / `RentalProgram.frm` | USER, ADMIN | ✅ `/reports/on-hire` | ✅ `/reports/on-hire` |
| Purchase › New / Edit / Print Purchase | `PurchaseForm.frm`, `frmPrintOrder.frm`, `Module3.bas` (CreatePOFormat, GeneratePOPrint, ConvertToWords, ShowPORevisionHistory) | PURCHASER, ADMIN | ✅ `/purchase-orders` | ✅ `/purchase-orders` (revisions, print, cancel) |
| Purchase › Item Stock (all sites) | `Ledgers.bas` ItemStock_AllSites | PURCHASER, ADMIN | ✅ `GET /stock/item/:code/all-sites` | ✅ `/item-stock` |
| Purchase › Item Rate Ledger | hidden [Item_Rate_Ledger] | PURCHASER, ADMIN | ✅ `/reports/rate-ledger` | ✅ same |
| Reports › Diesel Report | `FrmDieselReport.frm` (issues of diesel by vehicle) | all | ✅ `/reports/diesel` | ✅ same |
| Reports › View MRN / View MON | `Ledgers.bas` ViewMRN | all | ✅ | ✅ |
| Reports › Stock Report | `MonthlyStockReport.frm` | all | ✅ + `/reports/monthly-stock` | ✅ same |
| Reports › Item Ledger | `FrmItemLedger.frm`, `Ledgers.bas` GenerateItemLedger_Final | all | ✅ | ✅ |
| Reports › Vendor Ledger | `FrmSupplierLedger.frm`, `Ledgers.bas` GenerateVendorLedger | all | ✅ `/reports/vendor-ledger` | ✅ same |
| Reports › Cumulative Receipt | `cumReceipt.frm` | all | ✅ `/reports/cumulative-receipt` | ✅ same |
| Reports › Contractor Ledger detailed / monthwise | `FrmContractorLedger.frm` | all | ✅ `/reports/contractor-ledger`, `-detail`, `-monthly` | ✅ same |
| Admin Utils › New Item | `STOREProgram.frm`? / Module3 OpenNewItem | ADMIN | ✅ `/items` | ✅ `/items` |
| Admin Utils › New Supplier | `FrmSupplier.frm` | ADMIN | ✅ `/suppliers` | ✅ `/masters/suppliers` |
| Admin Utils › New User | Module3 OpenAddUser | ADMIN | ✅ `/users` | ✅ `/admin/users` |
| Session › Login / Logout | `loginform.frm`, Module3 LogoutUser | all | ✅ | ✅ |
| Dashboard | `DashBoard.bas` | all | ✅ | ✅ |

## Other VBA pieces

| VBA | What it does | New app |
|---|---|---|
| `Module1.bas` openCon*/closeCon* | ADO connections to the Excel files | ❌ replaced by TypeORM |
| `Module1.bas` GetDataFolder / GetConfigPath / config.txt | find the site folder on the share | ❌ replaced by `site` table |
| `Module1.bas` idle timeout (10 min) | auto-logout | ✅ `lib/useIdleLogout.ts` |
| `Module1.bas` GetCumReceipt / GetCumIssue | balance for issue/indent forms | ✅ `StockService.itemBalance` |
| `Module2.bas` IsWrongGSTIN, CleanVehicleNo, ToNumber | validation helpers | ✅ `common/calc/receipt-calc.ts` |
| `Module3.bas` ConvertToWords / NumberToWordsIndian | amount in words (lakh/crore) on PO print | ✅ `common/calc/amount-words.ts` |
| `ModLicence*.bas`, `ModRegistry.bas`, `Module4.GetDiskSerial`, hidden [Sheet20] | per-PC licence by disk serial | ❌ not needed (server-side auth) |
| `modFileSafety.bas` | timestamped backups of the Excel files | ✅ `deploy/backup.ps1` |
| `UserForm1.frm` | OCR of supplier invoices into MRN fields | ⬜ later (optional) |
| `frmVehicleDetails.frm`, `frmContractorAdd.frm`, `Contractor*.cls` | site masters | ✅ |
| `FrmAutoCalendar.frm`, `clsCalButton.cls` | date picker | ❌ native `<input type=date>` |
| `frmDuplicateMRN.frm` | duplicate invoice warning | ✅ 409 + confirm |
| `ClassBatch.cls`, `CLot.cls` | batch/lot tracking (FIFO?) | ❌ never used in the VBA |
