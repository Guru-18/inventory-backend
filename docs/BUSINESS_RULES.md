# Business rules (ported from the VBA)

Each rule names its legacy source so it can be checked ([how to open the VBA code](LEGACY_MAP.md)). Rules marked **TODO(verify)** need confirmation from the site / accounts team.

## Users, roles, sites (loginform.frm, Module3.bas ribbon callbacks)
- Login = username + password + **site**. The chosen site is the "working site" for the whole session.
- `USER` can only log in to the site in their user record. `PURCHASER`, `VIEWER`, `ADMIN` can pick any site.
- Expired accounts (`validUpto` in the past) cannot log in.
- Ribbon visibility = API permissions:
  - Data entry (MRN, MON, Issue, Return, Rentals): USER, ADMIN
  - Purchase (PO, item stock across sites, rate ledger): PURCHASER, ADMIN
  - Reports: USER, VIEWER, PURCHASER, ADMIN
  - Admin utils (items, suppliers, users): ADMIN
- Automatic logout after 10 minutes without activity, as in the workbook (web app: `lib/useIdleLogout.ts`).

## Stock (MonthlyStockReport.frm, Ledgers.bas, DashBoard.bas)
```
balance = Σ receipt accepted qty (converted to stock unit)
        − Σ material-out qty (MON: returned to supplier / transferred to another site)
        − Σ issued qty
        + Σ issue-return accepted qty
```
- Computed per site, per item code, up to an "as on" date. Never stored.
- Unit conversion: item has `unit1`, `conversion1`, `conversion2`; stock qty = qty × conversion2 / conversion1 when both set. **TODO(verify)** direction.
- The VBA **did not block** issuing more than the balance (it only displayed Cum. Receipt / Cum. Issue / Balance). The API keeps that and returns `warnings[]`. Decision D3 in [PROGRESS.md](PROGRESS.md).

## Receipt / MRN (ReceiptForm.frm)
- `rvNo` (RV_NO) is a running number per site.
- Supplier type → receipt type: SUPPLIER/CASH → PURCHASE, SITE → TRANSFER, RENTAL → RENTAL, else NOT KNOWN.
- **GST type** (`TxtSupplierGSTNo_Change`, line ~1698): if the first 2 digits of the supplier GSTIN = the site's state code, or GSTIN is `CASH` → CGST + SGST (rate/2 each); otherwise IGST.
- **Tolerance** (line ~1655): `if accepted + invoiceQty × tolerance% ≥ invoiceQty then bill invoiceQty else bill accepted`.
- Line amount = (rate − rate × discount%) × billed qty. Taxes on that amount. Line total = amount + taxes.
- Gross amount = Σ line totals + TCS. **TODO(verify)**: legacy stored GROSS_AMOUNT per row; check whether TCS is per invoice.
- **Duplicate check** (`IsDuplicateMRN`, line ~2101): same site + supplier + invoice no + challan no ⇒ warn with the existing MRN; user may still save (`allowDuplicate`).
- The same item cannot be added twice to one MRN **at the same rate** (line ~2906); a different rate is allowed. Imported MRNs may keep the repeats they have.
- A site USER editing a saved MRN cannot change date, supplier, GSTIN, gate entry, PO, challan, item code or accepted qty, or add/remove items (lines ~1800, ~2890). ADMIN can.
- Editing: lines that were not changed keep their stored amounts; changed lines are recalculated. The duplicate check runs on edit only if the supplier, invoice or challan changed.
- Invoice no or challan no is required (at least one).
- Net weight = gross − tare − moisture deduction (weighbridge items such as steel, RMC, aggregates).

## Issue (Issueform.frm)
- Mandatory: requested by (indented by), issued to (contractor / PC name or DEPARTMENTAL / NEW MACHINE / SAFETY), tower, area/cluster, slip no, at least one line with qty > 0.
- Slip number is the **paper slip number** typed by the store keeper (unique per site). The API gives the next number if it is left blank.
- Issue types: FREE ISSUE, CHARGEABLE ISSUE, RETURNABLE (legacy data also has the typos "FREE  ISSUE", "CHARGABLE ISSUE").
- Chargeable issues carry rate, GST%, handling charge → total debit amount charged to the contractor (contractor ledger). Debit = rate × qty + GST + handling charge (no GST on handling, **TODO(verify)**). Other issue types never carry charges.
- Editing: the slip number cannot be changed; lines that were not changed keep their stored values.

## Issue return (Returnform.frm)
- Same header as an issue. `qtyAccepted` goes back into stock. Return types: FREE ISSUE RETURN etc.
- Both quantities are mandatory (line ~126); accepted cannot be more than returned.
- Chargeable returns: credit = rate × accepted qty + GST. **TODO(verify)**

## Material out / MON (MaterialOutForm.frm)
- Party is a supplier (→ RETURN to supplier) or another site (→ TRANSFER). Has GST like an MRN, plus transporter, LR/GR, e-way bill, weights.
- MON number is a running number per site.
- Mandatory: party (from the supplier list), invoice no, challan no, item, qty and rate. Same party + invoice + challan is refused (line ~1484).
- A site USER editing a saved MON cannot change date, party, GSTIN, gate pass, challan, item code or qty, or add/remove items (lines ~1179, ~2243).
- Sending out more than the stock gives a warning, like issues.

## Rentals (RentalDataEntry.frm, RentalPartywise.frm)
- Movements per vendor + item: RECEIVED adds, RETURNED reduces the quantity on hire (legacy stored returns as negative qty).
- **Rent per day = rent per month per piece ÷ 30** (fixed 30 days, not calendar days).
- Rent for a period = rent/day × qty on hire × days (inclusive: `to − from + 1`), computed for each stretch between movements (`common/calc/rental-calc.ts`).
- The day of a movement is charged at the NEW quantity. A return without a rent keeps the current rate (the VBA would charge 0 from then on).

## Indent (INDENTFORM.frm)
- Number format `IND-0001` per site. Each line snapshots cumulative receipts, cumulative issues and balance at the time of the indent.
- Status OPEN → ORDERED when a purchase order uses it, back to OPEN when its last order is cancelled; CLOSED by hand. Only an OPEN indent can be edited.

## Purchase order (PurchaseForm.frm, Module3.bas)
- PO has revisions: editing a saved PO creates REV_NO + 1 and keeps the history (`PO_RevisionHistory`).
- Number: `PO-` / `WO-` / `RO-` / `CO-` + year + running number; printed with `-R<revision>`. The delivery date must be after the PO date.
- GST type as for MRN. (The VBA save code had the comparison the wrong way round; its form showed it correctly.)
- Up to 8 terms & conditions lines; payment terms / freight terms from lookups.
- Print shows amount in words in Indian numbering (lakh, crore) – `NumberToWordsIndian`.

## Reports (`modules/reports`)
- Monthly stock: receipt value = accepted qty × rate, **before discount and GST** (as in the VBA); issued, MON and returned are totals up to the month end; theoretical = received − issued − MON + returned; average rate = total value ÷ total qty.
- Cumulative receipt, vendor ledger: the amounts stored on the MRN (after discount).
- Contractor ledger: issued − accepted returns per item; debit and credit only from chargeable slips.
- Diesel: every item named exactly DIESEL (litres); the opening stock is calculated, not typed. Slips without a vehicle number are shown under their tower.

## Validation helpers (Module2.bas)
- GSTIN: 15 chars, pattern `[0-3][0-9][A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[A-Z0-9]`, state code 01–37.
- Vehicle number: upper-case, letters and digits only.
