# Site Inventory: the complete developer guide

How the Site Inventory web application is built, screen by screen, API by API and query by query, and how the work flows through it.
It covers both repositories: `backend` (API and database) and `frontend` (screens). Written for developers who are new to the project. Described as of 22-12-2026.

**Contents**

- **[0. Tech stack used](#0-tech-stack-used)**
  - [0.1 The stack in one picture](#01-the-stack-in-one-picture)
  - [0.2 Frontend](#02-frontend-stack)
  - [0.3 Backend](#03-backend-stack)
  - [0.4 Database, server and tools](#04-database-server-and-tools)
  - [0.5 Run it on your PC](#05-run-it-on-your-pc)
- **[1. Architecture](#1-architecture)**
  - [1.1 What the system does](#11-what-the-system-does)
  - [1.2 High-level design (HLD)](#12-high-level-design-hld)
  - [1.3 Low-level design of the backend](#13-low-level-design-of-the-backend)
  - [1.4 Low-level design of the frontend](#14-low-level-design-of-the-frontend)
  - [1.5 Database design](#15-database-design)
  - [1.6 Design decisions](#16-design-decisions)
  - [1.7 Known limits](#17-known-limits)
- **[2. Frontend: pages and components](#2-frontend-pages-and-components)**
  - [2.1 How a page appears](#21-how-a-page-appears)
  - [2.2 The five page patterns](#22-the-five-page-patterns)
  - [2.3 Every page](#23-every-page)
  - [2.4 Every component](#24-every-component)
  - [2.5 Data: Redux and RTK Query](#25-data-redux-and-rtk-query)
  - [2.6 How a form works](#26-how-a-form-works)
  - [2.7 Hooks and helpers](#27-hooks-and-helpers)
  - [2.8 Styling, phone and print](#28-styling-phone-and-print)
  - [2.9 Practice: add a new list page](#29-practice-add-a-new-list-page)
- **[3. Backend: APIs and database queries](#3-backend-apis-and-database-queries)**
  - [3.1 How a request travels](#31-how-a-request-travels)
  - [3.2 The syntax of a module](#32-the-syntax-of-a-module)
  - [3.3 Rules of all APIs](#33-rules-of-all-apis)
  - [3.4 Reading the queries](#34-reading-the-queries)
  - [3.5 The shared queries, Q1 to Q12](#35-the-shared-queries-q1-to-q12)
  - [3.6 Login](#36-login-apis) · [3.7 Receipts](#37-receipt-mrn-apis) · [3.8 Issues](#38-issue-apis) · [3.9 Returns](#39-issue-return-apis) · [3.10 Material out](#310-material-out-mon-apis)
  - [3.11 Indents](#311-indent-apis) · [3.12 Purchase orders](#312-purchase-order-apis) · [3.13 Rentals](#313-rental-apis) · [3.14 Stock](#314-stock-apis) · [3.15 Reports](#315-report-apis)
  - [3.16 Masters](#316-master-apis) · [3.17 Administration and files](#317-administration-and-file-apis)
  - [3.18 Business calculations](#318-business-calculations)
  - [3.19 Speed and tests](#319-speed-and-tests)
- **[4. How the work flows](#4-how-the-work-flows)**
  - [4.1 The whole process](#41-the-whole-process) · [4.2 First set-up](#42-first-set-up) · [4.3 Login and logout](#43-login-and-logout)
  - [4.4 Indent](#44-indent-ask-for-material) · [4.5 Purchase order](#45-purchase-order-buy-it) · [4.6 Receipt](#46-receipt-material-arrives) · [4.7 Issue](#47-issue-give-material-out) · [4.8 Return](#48-issue-return-material-comes-back) · [4.9 Material out](#49-material-out-material-leaves-the-site)
  - [4.10 Stock, with an example](#410-stock-with-an-example) · [4.11 Rentals](#411-rentals-hired-material) · [4.12 Correcting a document](#412-correcting-a-document) · [4.13 Scanned bills](#413-scanned-bills)
  - [4.14 Reports and month end](#414-reports-and-month-end) · [4.15 Masters and users](#415-masters-and-users) · [4.16 Go-live and backup](#416-go-live-and-backup) · [4.17 Messages and what to do](#417-messages-and-what-to-do)

**Words used in this guide**

| Word | Meaning |
|---|---|
| **MRN** | Material Receipt Note: material that arrived at the site. Its number is the *RV no* |
| **Issue slip** | Material given out of the store to a contractor or a department |
| **Issue return** | Issued material that came back to the store |
| **MON** | Material Out Note: material that left the site, back to a supplier or to another site |
| **Indent** | A request for material, made before anything is bought |
| **PO** | Purchase order: the order sent to the supplier |
| **Master** | A list that documents choose from: items, suppliers, contractors … |
| **Working site** | The site chosen at login. Everything entered belongs to it |
| **API** | An address of the backend that the screens call, such as `POST /api/receipts` |

---

# 0. Tech stack used

## 0.1 The stack in one picture

The program has three parts: screens (**frontend**), rules (**backend**) and storage (**database**). Almost all of it is written in one language, **TypeScript**: JavaScript with types, so that many mistakes are found before the program runs.

```mermaid
flowchart TB
  subgraph FE["Frontend: what the user sees"]
    direction LR
    N["Next.js 16<br/>pages and URLs"] --- R["React 19<br/>components"] --- RT["Redux Toolkit<br/>data and cache"] --- RH["React Hook Form<br/>forms"] --- T["Tailwind + shadcn/ui<br/>look"]
  end
  subgraph BE["Backend: rules and rights"]
    direction LR
    NE["NestJS 11<br/>APIs"] --- CV["class-validator<br/>checks input"] --- JW["JWT + bcrypt<br/>login"] --- TO["TypeORM<br/>talks to the database"] --- EX["exceljs<br/>Excel files"]
  end
  subgraph DB["Storage"]
    direction LR
    PG[("PostgreSQL 16/17<br/>all data")] --- UP[["uploads folder<br/>scanned bills"]]
  end
  FE -- "HTTP + JSON" --> BE
  BE -- "SQL" --> DB
  class N,R,RT,RH,T blue
  class NE,CV,JW,TO,EX amber
  class PG,UP green
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
```

> **In simple words:** think of a restaurant. The frontend is the waiter and the menu, the backend is the kitchen that follows the recipes, and the database is the store room. The guest never walks into the store room; everything goes through the kitchen.

## 0.2 Frontend stack

| Package | Version | What it does here | Why we chose it |
|---|---|---|---|
| `next` | 16.5 | Turns folders into pages, builds the app, passes `/api` calls to the backend | The folder is the URL, so a page is easy to find. Each page loads only its own code |
| `react`, `react-dom` | 19.3 | Draws the screen from components | The screen follows the data: change the data and React updates the screen |
| `@reduxjs/toolkit`, `react-redux` | 2.16 / 9.3 | Keeps the logged-in user, list filters and all data from the server (RTK Query) | Loading, caching, errors and refreshing are written once, not on every page |
| `react-hook-form` | 7.94 | All forms | Fast for long forms, because it does not redraw the whole page on every key |
| `tailwindcss`, `@tailwindcss/postcss` | 4.3 | Styling with small class names | No separate CSS file per component; all colours come from one theme |
| `shadcn/ui` with `radix-ui` | 1.9 | Buttons, dialogs, menus, tables | Works with keyboard and screen reader. The code is copied into our project, so we can change it |
| `class-variance-authority`, `cn` | 0.7 / 0.5 | Variants of a component (`outline`, `ghost`) and joining class names | Used by shadcn/ui |
| `lucide-react` | 1.95 | Icons | One consistent style |
| `sonner` | 2.0 | Small messages such as "Scan attached" | Simple call: `toast.success('…')` |
| `tw-animate-css` | 1.5 | Animations of dialogs and panels | Used by shadcn/ui |
| `@fontsource-variable/inter` | 5.3 | The font | Comes from our own server, not from a font website |

## 0.3 Backend stack

| Package | Version | What it does here | Why we chose it |
|---|---|---|---|
| `@nestjs/common`, `core`, `platform-express` | 11.2 | The framework of the API | Gives every feature the same shape: module, controller, service |
| `@nestjs/config` | 4.0 | Reads settings from `.env` | Passwords and addresses stay out of the code |
| `typeorm`, `@nestjs/typeorm` | 0.3 / 11.0 | Tables as classes; writes most SQL for us; transactions; migrations | Pure JavaScript; plain SQL is possible wherever it is clearer |
| `pg` | 8.23 | The connection to PostgreSQL | Used by TypeORM |
| `passport`, `passport-jwt`, `@nestjs/passport`, `@nestjs/jwt` | 0.7 / 4.0 / 11.0 / 11.0 | Creates and checks the login token | The standard way in NestJS |
| `bcryptjs` | 3.0 | Stores passwords as hashes | Slow on purpose, so guessing is slow too. No compiler needed on Windows |
| `class-validator`, `class-transformer` | 0.14 / 0.5 | Checks and converts what the browser sends | The rule stands next to the field it belongs to |
| `exceljs` | 4.4 | Excel export of reports, import of the old files | Reads and writes `.xlsx` with formats and formulas |
| `reflect-metadata`, `rxjs` | 0.2 / 7.8 | Needed inside NestJS | |
| `jest`, `ts-jest`, `@nestjs/testing` | 29.7 / 29.4 / 11.2 | Tests | |
| `ts-node`, `@nestjs/cli`, `@nestjs/schematics` | | Run scripts and build | |

## 0.4 Database, server and tools

| Part | What it does here |
|---|---|
| **PostgreSQL** 16 or 17 | The database. Runs as a Windows service on port 5432 |
| **Node.js** 20 or newer (22 recommended) | Runs both the backend and the frontend |
| **Caddy** | On the server: gives the users one secure address (HTTPS) |
| **Windows Task Scheduler** + PowerShell | On the server: starts the programs with Windows and makes the nightly backup |
| **Git** | Two repositories: `backend` and `frontend` |

> **Careful:** the project does not use Docker. PostgreSQL is installed directly on the PC.

## 0.5 Run it on your PC

```bash
# 1. Backend, in the folder backend
npm install
npm run migration:run     # creates the tables
npm run seed              # sites, list values and the first admin user
npm run start:dev         # API on http://localhost:4000/api

# 2. Frontend, in the folder frontend
npm install
npm run dev               # web app on http://localhost:3000
```

| Command | Where | What it does |
|---|---|---|
| `npm run lint` | both | Checks the types of the whole code |
| `npm run build` | both | Makes the version for the server |
| `npm test` | backend | 41 unit tests of the calculations and rules |
| `npm run test:e2e` | backend | 19 tests through the real API, in their own database schema |
| `npm run migration:generate` | backend | Writes a migration after you changed an entity |
| `npm run import:excel` | backend | Imports the old Excel files of one site |

The settings are in `backend/.env`: `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN` (8 hours), `PORT`, `UPLOAD_DIR`. Copy `.env.example` to start. Never commit `.env`.

---

# 1. Architecture

**Architecture** means: which parts are there, what is each one responsible for, and how do they talk to each other. We look at it from two distances:

- **HLD** (high-level design): the whole system from far away, like a city map.
- **LLD** (low-level design): inside one building, room by room.

## 1.1 What the system does

A construction site has a store. Cement, steel, diesel and tools arrive, are given to contractors, come back or go to another site. The program records each movement and can say at any moment: **how much of each item is in the store, who took what, and what did it cost?**

Before, this was an Excel workbook with VBA macros and a folder of files for each site. The web application replaces it.

| Problem in Excel | How the web app solves it |
|---|---|
| One folder of files per site, copied and synchronised | One database for all sites. Every document carries its `site_id` |
| Two users could get the same document number | The database gives the numbers, one at a time ([Q3](#q3-next-document-number)) |
| Two people saving at once could overwrite each other | Transactions, locks and a check for outdated screens ([4.12](#412-correcting-a-document)) |
| Passwords readable in a sheet | Only hashes are stored |
| Rights = which buttons are visible | The server checks the role on every call |
| Must be installed on each PC | A browser is enough, also on a phone |

## 1.2 High-level design (HLD)

### The three tiers

```mermaid
flowchart TB
  subgraph U["Users"]
    K["Store keeper<br/>USER"]
    P["Purchaser<br/>PURCHASER"]
    V["Viewer<br/>VIEWER"]
    A["Administrator<br/>ADMIN"]
  end
  subgraph T1["Tier 1: browser"]
    UI["React screens<br/>Redux store"]
  end
  subgraph T2["Tier 2: server"]
    N["Next.js :3000<br/>pages, passes /api on"]
    API["NestJS :4000<br/>rules, rights, maths"]
  end
  subgraph T3["Tier 3: data"]
    DB[("PostgreSQL<br/>:5432")]
    F[["uploads<br/>scanned bills"]]
  end
  K & P & V & A --> UI
  UI -- "HTTPS" --> N
  N -- "/api/*" --> API
  API -- "SQL" --> DB
  API -- "files" --> F
  class K,P,V,A grey
  class UI,N blue
  class API amber
  class DB,F green
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef grey fill:#f1f5f9,stroke:#94a3b8,color:#0f172a
```

| Tier | Job | Never does |
|---|---|---|
| **1. Browser** | Shows data, collects input, shows a preview of amounts | Decide what is allowed, or store final amounts |
| **2. Server** | Checks login and role, applies the rules, calculates, saves | Trust what the browser says |
| **3. Data** | Keeps everything safe and gives it back quickly | Contain business rules |

> **Why this way:** the rules exist in one place only. If a phone app is added later, it can use the same API and gets the same rules for free.

### Why one backend and not many small services

The backend is a **modular monolith**: one program, divided into clearly separated modules (receipts, issues, stock …). An issue changes the stock, the stock is shown on an indent, and an indent becomes a purchase order. These parts share the same tables and often one transaction. As separate services they would need network calls and complicated error handling, with no benefit for this number of users.

### How the browser reaches the API

The browser knows only one address. Next.js forwards every call that starts with `/api`:

```ts
// frontend/next.config.ts
const API_URL = process.env.API_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
};
```

> **Best practice:** one address means no cross-origin (CORS) problems, and only one port of the server has to be open.

### Who may do what

| Role | Sites | May do |
|---|---|---|
| `USER` | only the own site | Enter receipts, issues, returns, material out, rentals and indents; contractors, staff, vehicles; see reports |
| `PURCHASER` | any | Purchase orders, stock of all sites, rate ledger, open and close indents; see reports |
| `VIEWER` | any | Read documents and reports; stock of all sites. Changes nothing |
| `ADMIN` | any | Everything, also items, suppliers, sites, users, lists and the change log |

### On the server (deployment)

```mermaid
flowchart TB
  PC["PCs and phones<br/>of the sites"] -- "HTTPS :443" --> C["Caddy<br/>certificate"]
  subgraph W["One Windows server"]
    C --> NX["Next.js<br/>127.0.0.1:3000"]
    NX --> S["NestJS<br/>127.0.0.1:4000"]
    S --> D[("PostgreSQL")]
    S --> UP[["uploads"]]
    TS["Task Scheduler"] -. "starts at boot" .-> NX & S
    TS -. "every night" .-> B["backup.ps1"]
    B --> D & UP
  end
  B --> E[("Backup disk<br/>30 days")]
  class PC grey
  class C,NX blue
  class S,B,TS amber
  class D,UP,E green
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef grey fill:#f1f5f9,stroke:#94a3b8,color:#0f172a
```

`127.0.0.1` means "only from this computer". Nobody can reach Next.js or the API directly; every visitor has to pass Caddy. The steps are in [`deploy/DEPLOY.md`](../deploy/DEPLOY.md).

## 1.3 Low-level design of the backend

### 1.3.1 The folders

```text
backend/src/
  main.ts                 starts the program
  app.module.ts           list of all modules, global guards
  common/                 parts that many modules use
    auth/                   login check, roles
    calc/                   pure maths: tax, rent, totals, words
    database/               column types and names
    numbering.service.ts    document numbers
    audit.service.ts        change log
    pagination.ts           lists in pages
    document-lines.ts       checks on item lines
    locked-changes.ts       what a USER may not change
    slip-header.ts          header of issue and return slips
    item-resolver.ts        loads the items of a document
    text.ts                 cleans text ("  abc " becomes "ABC")
    db-exception.filter.ts  database errors in plain words
  database/               connection, migrations, first data (seed)
  modules/                one folder per feature
    receipts/  issues/  issue-returns/  material-out/  rentals/
    indents/  purchase-orders/  stock/  reports/
    items/  suppliers/  sites/  site-masters/  lookups/
    users/  auth/  audit/  attachments/
```

### 1.3.2 The layers

Every request passes the same layers from top to bottom. Each layer has one job.

```mermaid
flowchart TB
  R["HTTP request"] --> G1["JwtAuthGuard: who are you?"]
  G1 --> G2["RolesGuard: may your role do this?"]
  G2 --> P["ValidationPipe + DTO: is the input correct?"]
  P --> C["Controller: which method handles this URL?"]
  C --> S["Service: the business rules, in one transaction"]
  S --> K["common/calc<br/>maths"]
  S --> NU["NumberingService<br/>next number"]
  S --> ST["StockService<br/>balance"]
  S --> AU["AuditService<br/>change log"]
  S --> T["TypeORM: turns objects into SQL"]
  NU & ST & AU --> T
  T --> DB[("PostgreSQL")]
  class R grey
  class G1,G2,P red
  class C blue
  class S,K,NU,ST,AU amber
  class T,DB green
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
  classDef grey fill:#f1f5f9,stroke:#94a3b8,color:#0f172a
```

| Layer | Does | Does not |
|---|---|---|
| **Guard** | Lets the request in or stops it | Know anything about receipts or stock |
| **DTO** | Says which fields are allowed, and of which type | Look anything up in the database |
| **Controller** | Connects a URL to a method, names the roles, takes the site from the token | Contain rules |
| **Service** | Applies the rules, opens the transaction, saves | Know about HTTP or URLs |
| **`common/calc`** | Calculates money, tax and rent | Touch the database |
| **Entity** | Describes one table | Contain logic |

> **Best practice:** this is called *separation of concerns*. If the tax is wrong, look in `calc`. If a role is wrong, look in the controller. You never have to read everything.

### 1.3.3 The classes of one module

All modules look alike. This is the receipts module; if you understand it, you understand the others.

```mermaid
classDiagram
  direction LR
  class ReceiptsController {
    +list(user, query)
    +get(user, rvNo)
    +create(user, dto)
    +update(user, rvNo, dto)
    +remove(user, rvNo)
  }
  class ReceiptsService {
    +list() get() create() update() remove()
    -loadForUpdate()
    -build()
    -findSupplier()
    -refuseDuplicate()
    -buildLine()
  }
  class CreateReceiptDto {
    date
    supplierId
    invoiceNo
    lines : ReceiptLineDto[]
  }
  class Receipt {
    id
    siteId
    rvNo
    grossAmount
    lines : ReceiptLine[]
  }
  class ReceiptLine {
    itemCode
    acceptedQty
    stockQty
    lineTotal
  }
  class NumberingService {
    +next()
    +bumpTo()
  }
  class AuditService {
    +log()
  }
  ReceiptsController --> ReceiptsService : calls
  ReceiptsController ..> CreateReceiptDto : checks input
  ReceiptsService --> NumberingService
  ReceiptsService --> AuditService
  ReceiptsService ..> Receipt : saves
  Receipt "1" *-- "1..*" ReceiptLine
```

`+` means public, `-` private: only used inside the class. The private methods are the named steps of the work, so `create()` itself stays short and readable.

### 1.3.4 Saving a new document

```mermaid
sequenceDiagram
  autonumber
  actor U as Store keeper
  participant F as ReceiptForm
  participant C as Controller
  participant S as ReceiptsService
  participant D as PostgreSQL
  U->>F: fills the form, presses Save
  F->>C: POST /api/receipts + token
  Note over C: token, role and fields are checked
  C->>S: create(user, dto)
  S->>D: BEGIN
  S->>D: read site and supplier
  S->>D: is this bill already entered?
  alt yes, and not confirmed
    S->>D: ROLLBACK
    S-->>F: 409 with the existing MRN
    F->>U: "Possible duplicate. Save anyway?"
  else no
    S->>D: read all items
    Note over S: GST type, billed quantity,<br/>amounts and total
    S->>D: next RV number
    S->>D: INSERT receipt and lines
    S->>D: INSERT change log
    S->>D: COMMIT
    S-->>F: saved MRN
    F->>U: opens the MRN
  end
```

> **In simple words:** `BEGIN` … `COMMIT` is a **transaction**: all or nothing. If the power fails in the middle, the database behaves as if nothing had happened. There is never an MRN without its lines, or a number that is used but missing.

### 1.3.5 Changing a document

A change sends the **whole** document again (`PUT`). Three protections keep old data safe:

1. **Lock.** `SELECT … FOR UPDATE` makes a second person who saves the same document wait until the first is finished.
2. **Outdated screen.** Every line has an id, and lines get new ids on every save. If the form sends an id that no longer exists, somebody else saved in between, and the answer is `409: reload the page`.
3. **Unchanged values stay.** Old imported bills were sometimes rounded differently. Only lines whose quantity, rate, discount or tax was changed are calculated again. Correcting a remark never changes an amount.

The complete picture is in [4.12](#412-correcting-a-document).

### 1.3.6 Login and token

After the login, the server gives the browser a **JWT**: a small text with the user, the role and the site, signed with a secret key. The browser sends it with every call. Nobody can change it without breaking the signature.

```mermaid
flowchart TB
  L["POST /auth/login<br/>name, password, site"] --> Q{"User active?<br/>Password right?<br/>Not expired?<br/>Site allowed?"}
  Q -- no --> E["401 or 403"]
  Q -- yes --> T["Token<br/>userId, username, role,<br/>siteId, siteName"]
  T --> R["Every later call:<br/>Authorization: Bearer token"]
  R --> CH{"Signature right?<br/>User still active, with<br/>the same role and site?"}
  CH -- no --> E2["401: log in again"]
  CH -- yes --> OK["request continues"]
  class E,E2 red
  class T,R blue
  class OK green
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
```

> **Why this way:** the site is *inside* the signed token. No document API accepts a site from the request, so a user cannot enter data for another site, not even with a hand-made request.

### 1.3.7 States of an indent and an order

```mermaid
stateDiagram-v2
  direction LR
  state "Indent" as ind {
    [*] --> OPEN
    OPEN --> ORDERED: order saved
    ORDERED --> OPEN: last order cancelled
    OPEN --> CLOSED: by hand
    ORDERED --> CLOSED: by hand
    CLOSED --> OPEN: reopened
  }
  state "Purchase order" as po {
    [*] --> R0
    R0 --> R1: edit
    R1 --> R2: edit
    R0 --> CANCELLED
    R1 --> CANCELLED
    R2 --> CANCELLED
  }
```

Only an `OPEN` indent can be edited. Each edit of an order makes a new revision (R1, R2, R3 …). A cancelled order is final.

## 1.4 Low-level design of the frontend

### 1.4.1 The folders

```text
frontend/src/
  app/                    one folder per page; the folder is the URL
    layout.tsx              font, theme, Providers
    login/page.tsx          the only page without a menu
    (app)/                  everything after login
      layout.tsx              menu, header, login check
      receipts/page.tsx       /receipts
      receipts/new/page.tsx   /receipts/new
      receipts/[rvNo]/…       /receipts/120
  components/             our own components (27 files)
    ui/                     basic parts from shadcn/ui (22 files)
  store/                  Redux: session, list filters, server data
  lib/                    api call, rights, formats, preview maths, small hooks
    forms/                  per document: empty form, saved to form, form to request
  types/documents.ts      the documents as the API returns them
```

Brackets have a meaning in Next.js: `(app)` groups pages without appearing in the URL, and `[rvNo]` is a variable part of the URL.

### 1.4.2 The component tree

```mermaid
flowchart TB
  RL["app/layout.tsx"] --> PR["Providers<br/>store, messages, dialogs"]
  PR --> LG["login page"]
  PR --> AL["(app)/layout.tsx<br/>AppSidebar, header, login check"]
  AL --> P1["List page"] & P2["View page"] & P3["New / Edit page"] & P4["Report page"] & P5["Master page"]
  P1 --> DL["DocList"] --> DT["DataTable"]
  P2 --> FI["Fields, DataTable<br/>Attachments, PrintParts"]
  P3 --> EL["EditLoader"] --> FO["ReceiptForm,<br/>IssueForm …"] --> FP["FormSection<br/>LineGrid, FormBar"] --> FF["FormFields<br/>LineParts"]
  P4 --> RV["ReportView"] --> RTT["ReportTable"]
  P5 --> MS["MasterScreen"] --> FF2["DataTable<br/>FormFields"]
  DT & FI & FF & RTT & FF2 --> UI["components/ui<br/>button, input, table, card …"]
  class RL,PR,AL,LG navy
  class P1,P2,P3,P4,P5 blue
  class DL,EL,FO,RV,MS,FI amber
  class UI grey
  classDef navy fill:#1e3a5f,stroke:#0f2540,color:#ffffff
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef grey fill:#f1f5f9,stroke:#94a3b8,color:#0f172a
```

There are 40 pages after the login, but only five patterns. Pages are thin; the work is in the shared components. [2.2](#22-the-five-page-patterns) shows each pattern with its code.

### 1.4.3 How data moves

```mermaid
sequenceDiagram
  autonumber
  participant P as Page or form
  participant H as useGet / useSend
  participant S as Redux store (RTK Query)
  participant A as api() in lib/api.ts
  participant B as Backend
  P->>H: useGet({ resource: 'receipts' })
  H->>S: is it in the store?
  S-->>P: loading …
  S->>A: GET /receipts
  A->>B: request + token
  B-->>A: JSON
  A-->>S: data, tag "receipts"
  S-->>P: page draws the rows
  P->>H: send({ resource: 'receipts', method: 'POST' })
  H->>A: POST /receipts
  A->>B: request + token
  B-->>S: saved
  Note over S: everything tagged "receipts",<br/>"stock" and "reports" is outdated
  S->>A: loads again what is on the screen
```

> **In simple words:** a page never says "refresh the list". It says "I saved a receipt", and the store knows which data on the screen depends on receipts.

### 1.4.4 What is kept where

| Data | Kept in | Why there |
|---|---|---|
| Answers of the server | Redux (`server`) | Many components need them; refreshed after a save |
| Logged-in user | Redux (`session`), token in `localStorage` | Needed everywhere; survives a page reload |
| Search, filters and page of a list | Redux (`lists`) | "Back" from a document returns to the list as it was |
| What is typed in a form | React Hook Form | Belongs to one form only and changes with every key |
| "Is this menu open?" | `useState` in the component | Nobody else needs to know |

> **Best practice:** keep data as close as possible to where it is used, and only once. Data that is stored twice will one day disagree.

## 1.5 Database design

There are 25 tables, plus `migrations`, where TypeORM notes which changes have been made. A document always has two tables: the **header** (once per document) and the **lines** (once per item).

```mermaid
erDiagram
  site ||--o{ app_user : "home site"
  site ||..o{ receipt : ""
  site ||..o{ issue : ""
  site ||..o{ issue_return : ""
  site ||..o{ material_out : ""
  site ||..o{ indent : ""
  site ||..o{ purchase_order : ""
  site ||..o{ rental_transaction : ""
  supplier ||..o{ receipt : ""
  supplier ||..o{ purchase_order : ""
  receipt ||--|{ receipt_line : has
  issue ||--|{ issue_line : has
  issue_return ||--|{ issue_return_line : has
  material_out ||--|{ material_out_line : has
  indent ||--|{ indent_line : has
  purchase_order ||--|{ purchase_order_item : has
  purchase_order ||..o{ purchase_order_revision : "every save"
  indent ||..o{ purchase_order : "indent_no"
  item ||..o{ receipt_line : "item_code"
  item ||..o{ issue_line : "item_code"
  receipt {
    int site_id
    int rv_no
    date date
    text supplier_name
    text gst_type
    numeric gross_amount
  }
  receipt_line {
    int receipt_id
    text item_code
    numeric accepted_qty
    numeric stock_qty
    numeric rate
    numeric line_total
  }
  issue {
    int site_id
    int slip_no
    text issue_type
    text contractor_name
  }
  item {
    text code
    text unit
    numeric gst_rate
  }
```

Read `||--|{` as "one … has one or more …". Solid lines are foreign keys: the database itself guards them. Dotted lines are links by value that the backend checks.

| Group | Tables | What they hold |
|---|---|---|
| Masters for all sites | `site`, `app_user`, `item`, `supplier`, `lookup` | Sites, users, materials, suppliers, values of the drop-down lists |
| Masters per site | `contractor`, `staff`, `vehicle` | People and machines of one site |
| Stock documents | `receipt`, `receipt_line` | MRN |
| | `issue`, `issue_line` | Issue slips |
| | `issue_return`, `issue_return_line` | Return slips |
| | `material_out`, `material_out_line` | MON |
| Buying | `indent`, `indent_line` | Requests |
| | `purchase_order`, `purchase_order_item`, `purchase_order_revision` | Orders and all their old versions |
| Hire | `rental_transaction` | Hired material received and returned |
| Technical | `document_counter`, `audit_log`, `attachment` | Last numbers, change log, list of scanned bills |

**Six things to remember**

1. **There is no stock table.** Stock is added up from the documents each time, so it can never disagree with them ([4.10](#410-stock-with-an-example)).
2. **Lines keep a copy** of the item's description, unit and rates. If an item is renamed next year, last year's bill stays as it was.
3. **Unique indexes guard the numbers:** `(site_id, rv_no)`, `(site_id, slip_no)`, `(site_id, mon_no)`, `(site_id, indent_no)` and `po_no`. The database refuses a second document with the same number.
4. **Search indexes** make common searches fast: `item_code` on the stock lines; supplier + invoice + challan on `receipt`; vendor + item on rentals.
5. **Money is `NUMERIC`, never floating point:** quantities with 3 decimals, money with 2, rates with 4. Floating point would give 0.1 + 0.2 = 0.30000000000000004.
6. **Tables are changed only by migrations** (`src/database/migrations`). `synchronize` is off: starting the program never changes the database.

## 1.6 Design decisions

| Decision | Why | What it costs |
|---|---|---|
| Stock is calculated, not stored | Always right, also after an edit and for any past date | Reports read all movements. Today that takes about 0.1 second |
| One database, every row has `site_id` | Reports over all sites; one backup | Every query must filter by site |
| The site comes from the token | A faked request cannot reach another site | To change the site, log in again |
| The whole document in one `PUT` | One form, one transaction | The form must contain every stored field |
| Issuing more than in stock is allowed, with a warning | Receipts are sometimes entered late. The old program did the same | Stock can be negative for a while |
| Maths as pure functions | Can be tested without a database | The browser has a small copy for the preview, which must be kept the same |
| Hand-written SQL for stock and reports, TypeORM for the rest | Adding up is clearer and faster in SQL | Two styles in the code |

## 1.7 Known limits

- `site_id`, `supplier_id` and `item_code` on documents are not foreign keys. The backend checks them, but a direct change in the database is not stopped.
- The parent ids on the line tables (`receipt_id`, `issue_id` …) have no index, so opening one document reads the whole line table. With about 9,000 lines this takes 9 ms; add these indexes before the data grows much.
- There is no limit on failed logins.
- The token is in `localStorage`. A harmful script inside the page could read it.
- Deleting an MRN or a rental entry leaves its scanned bills behind.
- There is one server, and the backup runs at night. In the worst case one day of entries is lost.

---

# 2. Frontend: pages and components

A **component** is a function that returns a piece of screen. A **page** is a component with a URL. This section shows how the pages are built, the code (**syntax**) for each kind, and why it is done this way.

## 2.1 How a page appears

What happens when a user opens `/receipts/120`:

```mermaid
flowchart LR
  A["URL<br/>/receipts/120"] --> B["Next.js finds the folder<br/>receipts/[rvNo]/page.tsx"]
  B --> C["(app)/layout.tsx<br/>logged in? menu, header"]
  C --> D["page.tsx<br/>rvNo = 120"]
  D --> E["useGet asks<br/>GET /api/receipts/120"]
  E --> F["Loading …"]
  F --> G["Data is here:<br/>React draws the MRN"]
  class A,B navy
  class C,D blue
  class E,F amber
  class G green
  classDef navy fill:#1e3a5f,stroke:#0f2540,color:#ffffff
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
```

| File name | Meaning in Next.js |
|---|---|
| `page.tsx` | The page of this folder |
| `layout.tsx` | A frame around all pages below this folder. It stays while you move between pages |
| `[rvNo]` | A variable part of the URL. The page receives it as `params` |
| `(app)` | Only groups pages. It is not part of the URL |

The first line of most files is `'use client'`. It means: this code runs in the browser. Our data belongs to the logged-in user and the token is in the browser, so the pages load their data there.

## 2.2 The five page patterns

40 pages would be a lot of code if each one were written separately. They follow five patterns.

```mermaid
flowchart LR
  Q{"What does the<br/>page do?"} --> L["shows many documents"] --> L1["1. List page<br/>DocList"]
  Q --> V["shows one document"] --> V1["2. View page<br/>Fields + DataTable"]
  Q --> F["enters or changes one"] --> F1["3. Form page<br/>EditLoader + Form"]
  Q --> R["shows figures"] --> R1["4. Report page<br/>ReportView"]
  Q --> M["manages a master list"] --> M1["5. Master page<br/>MasterScreen"]
  class Q navy
  class L1,V1,F1,R1,M1 blue
  classDef navy fill:#1e3a5f,stroke:#0f2540,color:#ffffff
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
```

### Pattern 1: list page

**What it shows:** a search box, date filters, a table and page buttons. Example: `/receipts`.

```text
+--------------------------------------------------------+
|  Receipts (MRN)                              [ + New ]  |
|  [ Search ............ ]  [ From ]  [ To ]   [ Clear ]  |
|  RV no | Date       | Supplier       | Type     | Gross |
|  120   | 10-04-2026 | LOCAL TRADERS  | PURCHASE | 35,400|
|  119   | 09-04-2026 | DELHI TRADERS  | PURCHASE | 19,470|
|  4,619 records                     Page 1 of 93  [<][>] |
+--------------------------------------------------------+
```

**Syntax:**

```tsx
// app/(app)/receipts/page.tsx (shortened)
export default function ReceiptsPage() {
  const role = useSessionUser()?.role;
  return (
    <DocList<ReceiptRow>
      title="Receipts (MRN)"
      resource="receipts"                 // which API: GET /api/receipts
      newHref="/receipts/new"
      canCreate={can.dataEntry(role)}     // show the New button?
      columns={[
        { header: 'Date', cell: (receipt) => fmt.date(receipt.date) },
        { header: 'Supplier', cell: (receipt) => receipt.supplierName },
        { header: 'Gross ₹', cell: (receipt) => fmt.money(receipt.grossAmount), right: true },
      ]}
    />
  );
}
```

**How it works:** the page only names the API and the columns. `DocList` does the searching, loading, paging and error messages. `<DocList<ReceiptRow>` tells TypeScript how one row looks, so a typing mistake such as `receipt.suplierName` is found before the program runs.

> **Why this way:** seven document lists and the change log work exactly the same. If paging has to be improved, it is improved in one file.

> **Best practice:** *configuration instead of repetition*. The page says **what** to show; the component knows **how**.

### Pattern 2: view page

**What it shows:** one document, read only, with Print and Edit buttons and the scanned bills. Example: `/receipts/120`.

```tsx
// app/(app)/receipts/[rvNo]/page.tsx (shortened)
export default function ReceiptView({ params }: { params: Promise<{ rvNo: string }> }) {
  const { rvNo } = use(params);                          // 120 from the URL
  const role = useSessionUser()?.role;
  const { data: receipt, error } = useGet<ReceiptDoc>({ resource: 'receipts', path: `/${rvNo}` });

  if (error) return <ErrorBox text={error} />;           // 1. something went wrong
  if (!receipt) return <Loading />;                      // 2. still on its way
  return (                                               // 3. here it is
    <>
      <PrintHeader title={`MATERIAL RECEIPT NOTE NO. ${receipt.rvNo}`} />
      <PageHeader title={`MRN ${receipt.rvNo}`} back="/receipts">
        <PrintButton />
        {can.dataEntry(role) && <EditButton href={`/receipts/${receipt.rvNo}/edit`} />}
      </PageHeader>
      <Fields>
        <Field label="Supplier" value={receipt.supplierName} />
      </Fields>
      <DataTable rows={receipt.lines} rowKey={(line) => line.id} columns={[/* … */]} />
      <PrintSigns names={['Store keeper', 'Checked by', 'Store in-charge', 'Project manager']} />
      <Attachments entity="receipt" entityId={receipt.id} canAdd={can.dataEntry(role)} />
    </>
  );
}
```

**How it works:** `use(params)` reads the variable part of the URL. `useGet` returns `data` and `error`. The page handles the three possible states in a fixed order: error, loading, data.

> **Why this way:** the two early `return` lines guarantee that `receipt` exists below them. Nothing further down has to ask "is it loaded yet?".

> **Best practice:** always handle **error, loading and data**. Forgetting one of them is the most common reason for an empty white page.

### Pattern 3: form page (new and edit)

**What it shows:** the form, empty for a new document or filled for an edit.

```tsx
// app/(app)/receipts/new/page.tsx: the complete file
import { ReceiptForm } from '@/components/ReceiptForm';

export default function NewReceiptPage() {
  return <ReceiptForm />;
}
```

```tsx
// app/(app)/receipts/[rvNo]/edit/page.tsx
export default function EditReceiptPage({ params }: { params: Promise<{ rvNo: string }> }) {
  const { rvNo } = use(params);
  return (
    <EditLoader<ReceiptDoc> resource="receipts" path={`/${rvNo}`}>
      {(receipt) => <ReceiptForm existing={receipt} />}
    </EditLoader>
  );
}
```

**How it works:** `ReceiptForm` is the same component in both pages. Without `existing` it starts empty and sends `POST`; with `existing` it starts filled and sends `PUT`. `EditLoader` loads the document first and then calls the function between its tags with it (this is called a *render function*).

> **Why this way:** one form for new and edit means that a field can never exist in one and be forgotten in the other.

> **Best practice:** `EditLoader` keeps the first copy it received. If the data is reloaded in the background, the form does not restart and nothing you typed is lost.

### Pattern 4: report page

**What it shows:** filters, buttons Show, Excel and Print, and a table. All ten reports use **one** page: `/reports/[name]`.

```tsx
// app/(app)/reports/[name]/page.tsx (shortened)
const REPORTS: Record<string, { title: string; filters: Filter[] }> = {
  'monthly-stock':     { title: 'Monthly stock statement', filters: ['month'] },
  'vendor-ledger':     { title: 'Vendor ledger',           filters: ['supplier', 'range'] },
  'contractor-ledger': { title: 'Contractor ledger',       filters: ['contractor', 'range'] },
  diesel:              { title: 'Diesel report',           filters: ['month'] },
  // …
};
```

**How it works:** the table says which filters a report needs. The backend sends the columns together with the rows, so `ReportView` can draw any report without knowing it.

> **Why this way:** a new report needs one line here, one line in the menu and one method in the backend. No new screen.

> **Best practice:** nothing is loaded until *Show* is pressed, and old figures disappear when a filter changes. The heading and the numbers always belong together, also on paper.

### Pattern 5: master page

**What it shows:** a table with search, and a panel at the side to add or change a row. Example: `/items`.

```tsx
// app/(app)/items/page.tsx (shortened)
const config: MasterConfig = {
  title: 'Items',
  resource: 'items',
  paged: true,                    // the server searches and pages
  fields: [
    { key: 'code', label: 'Item code', required: true, createOnly: true },
    { key: 'description', label: 'Description', required: true },
    { key: 'gstRate', label: 'GST %', type: 'number', empty: 0 },
  ],
  columns: [
    { key: 'description', label: 'Description' },
    { key: 'code', label: 'Code' },
  ],
};
return <MasterScreen config={config} canEdit={can.admin(role)} />;
```

**How it works:** `fields` describes the form, `columns` the table. `createOnly` means the box is locked when editing, because an item code must never change.

> **Why this way:** items, suppliers, contractors, staff, vehicles, sites and users are seven lists with the same behaviour. They share one screen.

## 2.3 Every page

*Changes by* says which role can add or edit. Reading is allowed for all logged-in users unless the table says otherwise.

### Start and account

| URL | What the user sees | Built with | API |
|---|---|---|---|
| `/login` | Site, username and password | `SelectField`, `TextField`, `signIn()` | `GET /auth/sites`, `POST /auth/login` |
| `/` | Dashboard: five totals, buttons for new documents, latest receipts and issues, items below zero | `Card`, `useGet` four times | `/stock/dashboard`, `/receipts`, `/issues`, `/stock` |
| `/password` | Change own password | `TextField` | `POST /auth/change-password` |

On the dashboard each card loads its own data. A slow card does not hold up the others.

### Documents

| URL | What the user sees | Pattern | Changes by |
|---|---|---|---|
| `/receipts` | List of MRNs | 1 | |
| `/receipts/new` | New MRN | 3 `ReceiptForm` | USER, ADMIN |
| `/receipts/[rvNo]` | One MRN, print, scanned bills | 2 | |
| `/receipts/[rvNo]/edit` | Change an MRN | 3 `ReceiptForm` | USER (some fields locked), ADMIN |
| `/issues` | List of issue slips | 1 | |
| `/issues/new` | New issue slip, shows the stock while typing | 3 `IssueForm` | USER, ADMIN |
| `/issues/[slipNo]` | One slip | 2 | |
| `/issues/[slipNo]/edit` | Change a slip | 3 `IssueForm` | USER, ADMIN |
| `/issue-returns` | List of return slips | 1 | |
| `/issue-returns/new` | New return slip | 3 `IssueReturnForm` | USER, ADMIN |
| `/issue-returns/[slipNo]` | One return slip | 2 | |
| `/issue-returns/[slipNo]/edit` | Change a return slip | 3 `IssueReturnForm` | USER, ADMIN |
| `/material-out` | List of MONs | 1 | |
| `/material-out/new` | New MON | 3 `MaterialOutForm` | USER, ADMIN |
| `/material-out/[monNo]` | One MON | 2 | |
| `/material-out/[monNo]/edit` | Change a MON | 3 `MaterialOutForm` | USER (some fields locked), ADMIN |
| `/indents` | List of indents, filter by status | 1 | |
| `/indents/new` | New indent | 3 `IndentForm` | USER, ADMIN |
| `/indents/[indentNo]` | One indent; Close, Reopen, Make purchase order | 2 | status also PURCHASER |
| `/indents/[indentNo]/edit` | Change an open indent | 3 `IndentForm` | USER, ADMIN |
| `/purchase-orders` | List of orders, one site or all | 1 | only PURCHASER, ADMIN |
| `/purchase-orders/new` | New order; `?indent=IND-0001` takes over the lines of the indent | 3 `PurchaseOrderForm` | PURCHASER, ADMIN |
| `/purchase-orders/[id]` | One order, older revisions, cancel, print | 2 | PURCHASER, ADMIN |
| `/purchase-orders/[id]/edit` | Change = new revision | 3 `PurchaseOrderForm` | PURCHASER, ADMIN |
| `/rentals` | List of hired material movements | 1 | |
| `/rentals/new` | New entry; "Save and add next item" keeps the vendor | 3 `RentalForm` | USER, ADMIN |
| `/rentals/[id]` | Change an entry | 3 `RentalForm` | USER, ADMIN; delete ADMIN |

### Stock and reports

| URL | What the user sees | Built with | Who |
|---|---|---|---|
| `/stock` | Stock of every item as on a date | `ReportBar`, table | all |
| `/stock/ledger` | Every movement of one item with running balance | `ReportBar`, `DataTable` | all |
| `/item-stock` | One item at all sites | `ItemPicker`, `DataTable` | PURCHASER, VIEWER, ADMIN |
| `/reports/[name]` | Ten reports: `monthly-stock`, `cumulative-receipt`, `vendor-ledger`, `contractor-ledger`, `contractor-detail`, `contractor-monthly`, `diesel`, `rent`, `on-hire`, `rate-ledger` | `ReportView` | all; `rate-ledger` PURCHASER, ADMIN |

### Masters and administration

| URL | What the user sees | Built with | Changes by |
|---|---|---|---|
| `/items` | Items | `MasterScreen` | ADMIN |
| `/masters/[name]` | `suppliers`, `contractors`, `staff`, `vehicles` | `MasterScreen` | suppliers ADMIN; others USER, ADMIN |
| `/admin/sites` | Sites | `AdminOnly`, `MasterScreen` | ADMIN |
| `/admin/users` | Users | `AdminOnly`, `MasterScreen` | ADMIN |
| `/admin/lookups` | Values of the drop-down lists | `AdminOnly` | ADMIN |
| `/admin/audit` | Change log: who changed what, before and after | `AdminOnly`, `DocList` | nobody (read only) |

## 2.4 Every component

There are 27 components of our own. This map shows who uses whom.

```mermaid
flowchart LR
  subgraph Frame["Frame"]
    Providers
    AppSidebar
    AdminOnly
    Dialogs
    PageParts
  end
  subgraph Lists["Lists and views"]
    DocList --> DataTable
    MasterScreen --> DataTable
    ReportView
    DocumentParts
    PrintParts
    Attachments
  end
  subgraph Forms["Forms"]
    EditLoader
    DF["7 document forms"] --> FormParts
    DF --> LineParts --> FormFields
    DF --> FormFields
    FormFields --> IP["ItemPicker<br/>SupplierPicker<br/>Suggest"] --> Combobox
  end
  class Providers,AppSidebar,AdminOnly,Dialogs,PageParts navy
  class DocList,DataTable,MasterScreen,ReportView,DocumentParts,PrintParts,Attachments blue
  class EditLoader,DF,FormParts,LineParts,FormFields,IP,Combobox amber
  classDef navy fill:#1e3a5f,stroke:#0f2540,color:#ffffff
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
```

### 2.4.1 Frame

#### Component: Providers

Wraps the whole app and gives every component access to the store, the short messages and the dialogs.

```tsx
<Provider store={store}>
  <TooltipProvider>
    {children}
    <Toaster position="top-center" richColors closeButton />
    <DialogHost />
  </TooltipProvider>
</Provider>
```

> **Why this way:** the login is shared by all browser tabs. If you log in to another site in tab 2, `Providers` reloads tab 1. Otherwise you could enter a receipt for the wrong site without noticing.

#### Component: AppSidebar

The menu on the left. It is drawn from the list `NAV` in `lib/nav.ts`; on a phone it becomes a drawer.

```ts
{ label: 'Purchase orders', href: '/purchase-orders', icon: ShoppingCartIcon, show: can.purchase }
```

> **Best practice:** the menu is data. `show` decides by role. To add a menu item, add one line.

#### Component: AdminOnly

```tsx
<AdminOnly>
  <MasterScreen config={config} canEdit />
</AdminOnly>
```

Shows its content only to an admin, and a clear sentence to everybody else. It is for comfort; the real protection is in the backend.

#### Component: Dialogs

Three functions that ask the user something and **wait** for the answer:

```tsx
if (await confirmed({ title: 'Remove bill.pdf?', confirm: 'Remove', destructive: true })) { … }
await notice('Issue slip 501 saved. Please check the stock', 'DSL1: issuing 5 but only 0 in stock');
const reason = await ask({ title: 'Cancel PO-2026-001?', input: 'Reason' });   // null = cancelled
```

> **Why this way:** with `await`, the code reads from top to bottom like a conversation. The browser's own `confirm()` would work too, but it looks foreign and cannot ask for a reason.

#### Component: PageParts

Small parts for all pages: `PageHeader`, `ErrorBox`, `Loading`, `Empty`, `Field`, `Fields`, `Status`.

```tsx
<PageHeader title="Indent IND-0001" back="/indents" badge={<Status value="OPEN" />}>
  <PrintButton />
</PageHeader>
```

> **Best practice:** `Status` shows the word **and** a colour. A colour alone would be useless for a colour-blind user or on a black and white print.

### 2.4.2 Lists and views

#### Component: DocList

The searchable list (pattern 1). It has three parts that others use too: `SearchBox`, `FilterSelect` and `Pager`.

```tsx
const { state, change, clear } = useListState(resource);         // filters, kept in Redux
const { latest, error, loading } = useGet<{ items: T[]; total: number; pageSize: number }>({
  resource,
  path: qs({ ...state.extra, page: state.page, pageSize: 50, q: state.q, from: state.from, to: state.to }),
});
```

> **Why this way:** `latest` is the previous page while the next one is loading. The table turns slightly pale instead of jumping to an empty screen.

> **Best practice:** `SearchBox` waits until typing stops (250 ms). Typing "cement" sends one request and not six.

#### Component: DataTable

Draws rows from a list of columns. **One definition, two looks:** a table on a wide screen, one card per row on a phone. Paper always gets the table.

```tsx
<DataTable
  rows={receipt.lines}
  rowKey={(line) => line.id}
  columns={[
    { header: 'Item', cell: (line) => line.itemDescription, title: true },     // heading of the card
    { header: 'Rate', cell: (line) => fmt.money(line.rate), right: true },     // numbers on the right
  ]}
  total={[{ label: 'Gross amount', value: fmt.money(receipt.grossAmount), strong: true }]}
/>
```

> **Best practice:** `rowKey` gives React a fixed name for each row. React then knows which row changed and redraws only that one.

#### Component: MasterScreen

Table and edit panel for a master list (pattern 5). The panel slides in from the side (`Sheet`), so you do not lose your place in the table.

#### Component: ReportView

Filters, buttons and table of a report (pattern 4). It exports `ReportBar` (the row with Show, Excel and Print) and `ReportTable`. Item codes in a report are links to the item ledger; RV numbers are links to the MRN.

#### Component: DocumentParts

What all view pages share: `PrintButton`, `EditButton`, `ItemCodeLink` and the function `numberWithDate`.

```tsx
<ItemCodeLink code="CEM1" />                 // opens /stock/ledger?code=CEM1
numberWithDate('A-1', '2026-04-10')          // "A-1 / 10-04-2026"
```

#### Component: PrintParts

`PrintHeader` (company, site, title), `PrintSigns` (signature lines) and `PrintPage` (upright or landscape). They are invisible on the screen and appear only on paper, with the class `hidden print:block`.

> **Why this way:** the browser prints the page itself. There is no second print layout to maintain and no PDF program to install.

#### Component: Attachments

The scanned bills of a document.

```tsx
<Attachments entity="receipt" entityId={receipt.id} canAdd={can.dataEntry(role)} />
```

> **Best practice:** the size is checked in the browser first (a quick answer) and again by the server (real safety).

### 2.4.3 Form parts

#### Component: FormFields

One component per kind of box. All are connected to React Hook Form in the same way.

| Component | For |
|---|---|
| `TextField` | Text, date, month, password |
| `NumberField` | Quantities and amounts |
| `SelectField` | Choose from a short list |
| `AreaField` | Longer text |
| `CheckField` | Yes / no |
| `SuggestField` | Suggestions, but any text is allowed |
| `ItemField`, `SupplierField` | Search in the master list |
| `Shown` | A calculated value that cannot be typed |

```tsx
<TextField control={control} name="date" label="Receipt date" type="date" required="Enter the date" />
```

Inside, each box does the same three steps: `useField` connects it to the form and its checks, `FieldFrame` draws label, hint and error, and in the middle is the input.

`required` is not `true` but the **message** the user will read. `useSaving` in the same file handles the state of the Save button and the message for the whole form.

> **Best practice:** `NumberField` ignores the mouse wheel. In a normal number box, scrolling the page can silently change 100 to 99.

#### Component: FormParts

| Part | Job |
|---|---|
| `FormSection` | A titled group of boxes; the number of columns follows the width |
| `LineGrid` | The item lines: a table when there is room, cards when there is not |
| `FormBar` | The error message and the Save button, always visible at the bottom |

```tsx
<LineGrid {...lineRows} columns={columns} footer={<LineTotal label="Gross amount">{total}</LineTotal>} />
```

> **Why this way:** `LineGrid` looks at the width of **its own box** (a *container query*), not of the whole screen. It is also right when the menu is open and takes space away.

#### Component: LineParts

The boxes of one item line: `LineItemField`, `LineNumberField`, `LineSmallTexts`, `LineUnit`, `LineUnitAndMake`, `LineUsedFor`, `LineTotal`; and `useLineRows`, which adds and removes lines.

```tsx
const lineRows = useLineRows(control, emptyLine);
<LineNumberField control={control} index={1} field="rate" />    // the box "lines.1.rate"
```

The form keeps its lines in a list called `lines`. `lines.1.rate` is the rate of the second line, because counting starts at 0.

#### Component: Combobox

A text box with a list below it: type, use the arrow keys, press Enter. It is the base of the next three.

#### Component: ItemPicker

Searches items by code or name on the server.

```tsx
const asked = useDebounced(text);                              // wait until typing stops
const { data } = useGet(asked.length > 1 ? { resource: 'items', path: qs({ pageSize: 20, active: 1, q: asked }) } : null);
const ready = text.length > 1 && asked === text && !!data;     // the answer belongs to this text
```

> **Best practice:** results of an older search are never offered. Otherwise a fast typist who presses Enter would pick the wrong item.

#### Component: SupplierPicker

The same for suppliers; it also shows the GSTIN, because names can be similar.

#### Component: Suggest

Offers known values but accepts anything. Used for contractors, towers and staff, where a new name must not stop the work.

#### Component: EditLoader

Loads a document, checks the role, then shows the form (pattern 3).

### 2.4.4 Document forms

| Component | Form for | Special in this form |
|---|---|---|
| `ReceiptForm` | MRN | GST type and totals while typing; asks when a bill looks like a duplicate; some fields locked for a USER on edit |
| `IssueForm` | Issue slip | Shows the stock of each item, red when short; rate columns appear only for chargeable issues |
| `IssueReturnForm` | Return slip | Returned and accepted quantity; credit to the contractor |
| `MaterialOutForm` | MON | Party can be a supplier or a site; transporter details |
| `IndentForm` | Indent | Technical details per item, budget rate |
| `PurchaseOrderForm` | Purchase order | Takes over an indent; terms and conditions; every save is a revision |
| `RentalForm` | Rental entry | One item per entry; "Save and add next item" |

### 2.4.5 Basic parts in components/ui

The 22 parts of shadcn/ui: `alert`, `alert-dialog`, `avatar`, `badge`, `button`, `card`, `checkbox`, `dialog`, `dropdown-menu`, `field`, `input`, `label`, `native-select`, `popover`, `separator`, `sheet`, `sidebar`, `skeleton`, `sonner`, `table`, `textarea`, `tooltip`.

```tsx
<Button>Save</Button>
<Button variant="outline" size="sm">Print</Button>
<Button asChild><Link href="/receipts/new">New</Link></Button>    {/* looks like a button, is a link */}
```

> **Why this way:** `asChild` gives a link the look of a button. It stays a real link, so "open in new tab" works.

## 2.5 Data: Redux and RTK Query

Redux is one shared memory (the **store**) for the whole app. RTK Query is the part that talks to the server.

### The store

```ts
// store/index.ts
export const store = configureStore({
  reducer: {
    session: sessionReducer,                             // who is logged in
    lists: listsReducer,                                 // search and page of every list
    [inventoryApi.reducerPath]: inventoryApi.reducer,    // everything from the server
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(inventoryApi.middleware),
});
```

### Reading: useGet

```tsx
const { data, error, loading } = useGet<ReceiptDoc>({ resource: 'receipts', path: '/120' });
const units = useGet<Unit[]>({ resource: 'lookups', path: '?category=UNIT' }, 300);   // may be 5 minutes old
const item  = useGet<Item>(code ? { resource: 'items', path: `/by-code/${code}` } : null);  // null = do not ask yet
```

| Result | Meaning |
|---|---|
| `data` | The answer to exactly this question; `undefined` while it is on its way |
| `latest` | The last answer, also while a new one is loading |
| `error` | The message, or an empty text |
| `loading` | A request is running |
| `refetch` | Ask again |

### Writing: useSend

```tsx
const send = useSend();
const saved = await send<{ rvNo: number }>({ resource: 'receipts', method: 'POST', json: toRequest(values) });
```

It throws a `Failure` with `status` and `message` when the server refuses.

### How the screen stays up to date

```ts
// store/inventory-api.ts
const ALSO_CHANGES = {
  receipts: ['stock', 'reports'],
  'material-out': ['stock', 'reports'],
  issues: ['stock', 'reports'],
  'issue-returns': ['stock', 'reports'],
  rentals: ['reports'],
  'purchase-orders': ['indents', 'reports'],
};
```

```mermaid
flowchart LR
  S["Save a receipt"] --> T1["tag receipts"] & T2["tag stock"] & T3["tag reports"] & T4["tag audit"]
  T1 --> R1["receipt lists reload"]
  T2 --> R2["dashboard and stock reload"]
  T3 --> R3["open report reloads"]
  T4 --> R4["change log reloads"]
  class S amber
  class T1,T2,T3,T4 blue
  class R1,R2,R3,R4 green
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
```

Every answer carries a **tag**: the first word of its URL. Saving marks the tags as outdated, and what is on the screen loads again.

> **Why this way:** the backend uses the same URL pattern everywhere, so one query and one mutation are enough for the whole API. There is no separate code per API.

> **Best practice:** at login and logout the whole store is emptied (`forget()`). The next user never sees figures of the previous one.

## 2.6 How a form works

Example: the issue slip.

```mermaid
flowchart TB
  A["Saved slip, or nothing"] -- "startValues()" --> B["Form values<br/>what is in the boxes"]
  B -- "useForm" --> C["Boxes on the screen"]
  C -- "typing" --> B
  B -- "useWatch" --> D["Preview: stock, debit"]
  C -- "Save" --> E{"All checks passed?"}
  E -- no --> F["Red message at the box"]
  E -- yes --> G["toRequest()<br/>removes empty lines"]
  G -- "send()" --> H{"Server says"}
  H -- "saved" --> I["Open the slip"]
  H -- "saved, with warnings" --> J["Show the warnings,<br/>then open the slip"]
  H -- "refused" --> K["Message above Save,<br/>nothing typed is lost"]
  class A,B navy
  class C,D blue
  class E,H amber
  class F,K red
  class G grey
  class I,J green
  classDef navy fill:#1e3a5f,stroke:#0f2540,color:#ffffff
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
  classDef grey fill:#f1f5f9,stroke:#94a3b8,color:#0f172a
```

The data part of each form is in its own file, `lib/forms/<document>-values.ts`, with three functions:

| Function | Job |
|---|---|
| `emptyLine()` | One empty item line |
| `startValues(existing)` | Saved document → values of the boxes. Without a document: an empty form with today's date |
| `toRequest(values)` | Values of the boxes → what the API expects |

The form itself, shortened:

```tsx
export function IssueForm({ existing }: { existing?: IssueDoc }) {
  const send = useSend();
  const form = useForm<IssueFormValues>({ defaultValues: startValues(existing) });
  const { control, handleSubmit } = form;
  const saving = useSaving(form);

  const save = handleSubmit(async (values) => {
    if (!values.lines.some((line) => line.item)) return saving.fail('Add at least one item');
    try {
      const saved = await send<{ slipNo: number; warnings?: string[] }>({
        resource: 'issues',
        path: existing ? `/${existing.slipNo}` : '',
        method: existing ? 'PUT' : 'POST',
        json: toRequest(values),
      });
      if (saved.warnings?.length) await notice(`Issue slip ${saved.slipNo} saved. Please check the stock`, saved.warnings.join('\n'));
      saving.leave(`/issues/${saved.slipNo}`);
    } catch (error) {
      saving.fail(failure(error).message);
    }
  }, saving.invalid);
```

> **Why this way:** what the form *looks like* is in the component, how the data is *translated* is in `-values.ts`. Each file is short and has one subject.

> **Best practice:** the amounts on the screen are only a **preview** (`lib/calc.ts`). The server calculates again and stores its own result. A changed browser can therefore never save a wrong total.

## 2.7 Hooks and helpers

A **hook** is a function whose name starts with `use` and that gives a component some ability.

| Hook or helper | File | What it does |
|---|---|---|
| `useSessionUser()` | `lib/useSession.ts` | The logged-in user, or `null` |
| `useDebounced(value)` | `lib/useDebounced.ts` | The value, 250 ms after the last change |
| `useIdleLogout()` | `lib/useIdleLogout.ts` | Logs out after 10 minutes without mouse or keyboard; shared by all tabs |
| `useLookup('UNIT')` | `lib/useLookup.ts` | The values of one drop-down list |
| `useSlipLists()` | `lib/useSlipLists.ts` | Contractors, staff, towers and types for issue and return forms |
| `useSiteInfo()` | `lib/useSiteInfo.ts` | State code and addresses of the working site |
| `useIsMobile()` | `lib/hooks/use-mobile.ts` | Is the screen narrower than 768 px? Used by the menu |
| `api()`, `download()` | `lib/api.ts` | One call to the server with the token; saves a file |
| `can.dataEntry(role)` … | `lib/api.ts` | May this role do that? Same groups as in the backend |
| `fmt.money`, `fmt.qty`, `fmt.date` | `lib/api.ts` | 35400 → 35,400.00; 2026-04-10 → 10-04-2026 |
| `signIn()`, `signOut()`, `fetchOnce()` | `store/index.ts` | Login, logout, one answer outside of drawing |
| `previewLine()`, `calcIssueLine()` | `lib/calc.ts` | Preview of amounts |

```ts
// lib/useDebounced.ts: a complete hook
export function useDebounced<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);     // a new key came: forget the old timer
  }, [value, delay]);
  return debounced;
}
```

> **Best practice:** `fmt.today()` uses the time zone of India. The usual `toISOString()` works in UTC and gives **yesterday** before 05:30 in the morning.

## 2.8 Styling, phone and print

```css
/* app/globals.css: the theme */
--primary: oklch(0.47 0.15 256);          /* blue: buttons, links */
--sidebar: oklch(0.255 0.045 260);        /* navy: menu */
--sidebar-primary: oklch(0.8 0.15 78);    /* amber: active menu item */
```

- **Colours have names.** Components write `bg-primary` and never a colour value. A new look is a change in one file.
- **Phone first.** `grid-cols-2 lg:grid-cols-4` means: two columns, and four on a large screen. Below 768 px the menu becomes a drawer and tables become cards.
- **Print.** `print:hidden` hides menus and buttons; a print style repeats the table headings on each page.
- **Keyboard and screen reader.** Every box has a label, also where it is not visible (`aria-label`).

## 2.9 Practice: add a new list page

Suppose the backend already has `GET /api/tools`. These four steps give a complete page with search, paging and phone view:

1. Add `'tools'` to `RESOURCES` in `store/inventory-api.ts`.
2. Create `app/(app)/tools/page.tsx`:

```tsx
'use client';

import { DocList } from '@/components/DocList';

interface ToolRow { id: number; name: string; serialNo: string }

export default function ToolsPage() {
  return (
    <DocList<ToolRow>
      title="Tools"
      resource="tools"
      dates={false}
      columns={[
        { header: 'Name', cell: (tool) => tool.name },
        { header: 'Serial no', cell: (tool) => tool.serialNo },
      ]}
    />
  );
}
```

3. Add a line to `NAV` in `lib/nav.ts`.
4. Run `npm run lint`, then look at the page on a wide and on a narrow screen.

---

# 3. Backend: APIs and database queries

The backend has **81 APIs**. This section first shows how one is built, then explains the queries that many APIs share, and then goes through every API: its purpose, what to send, what comes back and which queries run.

The SQL in this section was recorded from the running program. It is shortened for reading: long column lists are written as `…`, and the quotation marks and internal names of TypeORM are left out.

**Where to find what**

| You want to … | API group | Main tables | Section |
|---|---|---|---|
| log in | `/auth` | `app_user`, `site` | [3.6](#36-login-apis) |
| enter material that arrived | `/receipts` | `receipt`, `receipt_line` | [3.7](#37-receipt-mrn-apis) |
| give material out | `/issues` | `issue`, `issue_line` | [3.8](#38-issue-apis) |
| take material back | `/issue-returns` | `issue_return`, `issue_return_line` | [3.9](#39-issue-return-apis) |
| send material away | `/material-out` | `material_out`, `material_out_line` | [3.10](#310-material-out-mon-apis) |
| ask for material | `/indents` | `indent`, `indent_line` | [3.11](#311-indent-apis) |
| order material | `/purchase-orders` | `purchase_order`, `purchase_order_item`, `purchase_order_revision` | [3.12](#312-purchase-order-apis) |
| record hired material | `/rentals` | `rental_transaction` | [3.13](#313-rental-apis) |
| see the stock | `/stock` | the four stock documents | [3.14](#314-stock-apis) |
| get a report | `/reports` | documents and masters | [3.15](#315-report-apis) |
| maintain the lists | `/items`, `/suppliers`, `/sites`, `/contractors`, `/staff`, `/vehicles`, `/lookups` | one table each | [3.16](#316-master-apis) |
| manage users, changes and files | `/users`, `/audit`, `/attachments` | `app_user`, `audit_log`, `attachment` | [3.17](#317-administration-and-file-apis) |

> **How to read this section:** if you are new, read 3.1 to 3.5 in order. After that, open the group you need.

## 3.1 How a request travels

```mermaid
flowchart TB
  A["Browser<br/>PUT /api/receipts/120"] --> B{{"Token valid?"}}
  B -- no --> X1["401"]
  B -- yes --> C{{"Role allowed?"}}
  C -- no --> X2["403"]
  C -- yes --> D{{"Fields correct?"}}
  D -- no --> X3["400"]
  D -- yes --> E["Controller, then service"]
  E -- "a rule is broken" --> X4["400, 403, 404 or 409"]
  E --> G[("Database")]
  G -- "refused" --> X5["Error in plain words"]
  G --> H["200 or 201 with JSON"]
  class A,E blue
  class B,C,D amber
  class G,H green
  class X1,X2,X3,X4,X5 red
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
```

| Code | Meaning | Example |
|---|---|---|
| 200, 201 | Done; 201 when something was created | |
| 400 | What was sent is not correct | "Enter an invoice number or a challan number" |
| 401 | Not logged in | "Please log in again" |
| 403 | Logged in, but not allowed | "Your role cannot perform this action" |
| 404 | Not found **at this site** | "MRN 9999 not found" |
| 409 | Conflicts with what is already saved | Duplicate, or changed by someone else |

> **Best practice:** the guards are global (`app.module.ts`). A new API is protected from the first moment, even if its author forgets about security.

## 3.2 The syntax of a module

The five files of a module, with receipts as the example.

### Entity: one class = one table

```ts
// receipt.entity.ts
@Entity('receipt')                                                          // table name
@Index(['siteId', 'rvNo'], { unique: true })                                // no number twice at a site
@Index(['siteId', 'supplierName', 'invoiceNo', 'challanNo'])                // fast duplicate check
export class Receipt extends BaseEntity {                                   // id, createdAt, updatedAt
  @Column({ type: 'int' })
  siteId: number;                                                           // column site_id

  @Column({ type: 'varchar', length: 60, nullable: true })
  invoiceNo: string | null;

  @Column({ ...MONEY })                                                     // NUMERIC(14,2)
  grossAmount: number;

  @OneToMany(() => ReceiptLine, (line) => line.receipt, { cascade: true })  // saved together
  lines: ReceiptLine[];
}
```

> **In simple words:** the words with `@` are **decorators**: labels that tell the framework what the thing below them is. TypeScript writes `siteId`, the database `site_id`; `SnakeNamingStrategy` translates.

### DTO: what may be sent

```ts
// receipts.dto.ts
export class CreateReceiptDto {
  @IsDateString() date: string;
  @IsOptional() @IsString() invoiceNo?: string;

  @IsArray()
  @ArrayMinSize(1)                       // at least one line
  @ValidateNested({ each: true })        // check every line too
  @Type(() => ReceiptLineDto)
  lines: ReceiptLineDto[];
}
```

> **Best practice:** unknown fields are **refused**, not ignored (`forbidNonWhitelisted`). If somebody sends `siteId: 5`, the answer is 400.

### Controller: the URLs

```ts
// receipts.controller.ts
@Controller('receipts')                                      // /api/receipts
export class ReceiptsController {
  constructor(private readonly receipts: ReceiptsService) {} // NestJS hands over the service

  @Roles(...DATA_ENTRY)                                      // USER and ADMIN
  @Put(':rvNo')                                              // PUT /api/receipts/120
  update(
    @CurrentUser() user: AuthUser,                           // from the token
    @Param('rvNo', ParseIntPipe) rvNo: number,               // from the URL, as a number
    @Body() dto: CreateReceiptDto,                           // from the body, checked
  ) {
    return this.receipts.update(user, rvNo, dto);
  }
}
```

> **Why this way:** the service is not created with `new`. NestJS creates it once and hands it to everyone who needs it. This is called **dependency injection**; it also makes testing easy.

### Service: the rules

```ts
// receipts.service.ts
async create(user: AuthUser, dto: CreateReceiptDto) {
  return this.dataSource.transaction(async (manager) => {
    const receipt = await this.build(manager, user, dto);                              // check and calculate
    receipt.rvNo = await this.numbering.next(manager, user.siteId, 'RECEIPT');         // number
    receipt.createdBy = user.username;

    const saved = await manager.getRepository(Receipt).save(receipt);                  // header + lines
    await this.audit.log(manager, user, 'receipt', saved.id, 'CREATE', null, { rvNo: saved.rvNo });
    return saved;
  });
}
```

`build()` turns what was typed into a finished document. `create()` and `update()` both use it, so the rules are the same for both. All steps use the same `manager`; that is what keeps them in one transaction.

### Module: ties the parts together

```ts
// receipts.module.ts
@Module({ controllers: [ReceiptsController], providers: [ReceiptsService] })
export class ReceiptsModule {}
```

## 3.3 Rules of all APIs

- Every address starts with `/api`. Input and output are JSON, except files and Excel.
- Every call needs `Authorization: Bearer <token>`. Only three do not: `GET /auth/sites`, `POST /auth/login` and `GET /health`.
- Lists take `page`, `pageSize` (at most 500) and `q` (search text); documents also `from` and `to`. They answer `{ items, total, page, pageSize }`.
- Dates look like `2026-04-10`.
- An error looks like `{ "statusCode": 400, "message": "…" }`.
- "The site" always means the working site in the token.

| Role group in the code | Roles |
|---|---|
| Login | everybody who is logged in |
| `REPORTS` | USER, VIEWER, PURCHASER, ADMIN |
| `DATA_ENTRY` | USER, ADMIN |
| `PURCHASE` | PURCHASER, ADMIN |
| `ADMIN_ONLY` | ADMIN |

## 3.4 Reading the queries

### The SQL words used in this project

| SQL | Meaning |
|---|---|
| `SELECT … FROM receipt` | Read from the table receipt |
| `WHERE site_id = $1` | Only rows that fit. `$1` is a value sent separately |
| `JOIN receipt_line l ON l.receipt_id = r.id` | Put the matching lines next to the header |
| `LEFT JOIN` | The same, but keep rows that have no match |
| `UNION ALL` | Put the rows of two queries under each other |
| `GROUP BY item_code` | One result row per item |
| `SUM(qty)`, `COUNT(*)`, `MAX(…)` | Add up, count, largest value of the group |
| `SUM(CASE WHEN kind = 'ISSUE' THEN qty ELSE 0 END)` | Add up only the issues |
| `SUM(qty) FILTER (WHERE …)` | The same, shorter |
| `COALESCE(x, 0)` | x, or 0 when x is empty (`NULL`) |
| `ILIKE '%steel%'` | Contains "steel", capital letters do not matter |
| `ORDER BY … DESC` | Sort, largest or newest first |
| `LIMIT 50 OFFSET 100` | Skip 100 rows, then give 50: page 3 |
| `x::float`, `x::text` | Change the type to number or text |
| `FOR UPDATE` | Lock these rows until the transaction ends |

> **Careful:** values are **never** pasted into the SQL text. They travel separately as `$1`, `$2`. That is what stops *SQL injection*, where somebody types SQL into a search box. The few names that are put into the text, such as a table name, come from fixed lists in our code.

### How TypeORM code becomes SQL

| TypeORM | SQL it runs |
|---|---|
| `repo.find({ where: { siteId: 1 }, order: { name: 'ASC' } })` | `SELECT … FROM contractor WHERE site_id = $1 ORDER BY name ASC` |
| `repo.findOneBy({ id: 5 })` | `SELECT … FROM site WHERE id = $1 LIMIT 1` |
| `repo.findBy({ code: In(['CEM1', 'STL1']) })` | `SELECT … FROM item WHERE code IN ($1, $2)` |
| `repo.exist({ where: { code } })` | `SELECT 1 … WHERE EXISTS (SELECT 1 FROM item WHERE code = $1) LIMIT 1` |
| `ILike('%cem%')` | `description ILIKE $1` |
| `Not(5)` | `id != $1` |
| `repo.save(newObject)` | `INSERT INTO … VALUES (…) RETURNING id, …` |
| `repo.save(changedObject)` | `SELECT` the stored row, then `UPDATE` only the changed columns |
| `repo.update(5, { status: 'OPEN' })` | `UPDATE indent SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id IN ($2)` |
| `repo.delete({ receiptId: 5 })` | `DELETE FROM receipt_line WHERE receipt_id = $1` |
| `lock: { mode: 'pessimistic_write' }` | `… FOR UPDATE` |
| `dataSource.transaction(async (manager) => …)` | `START TRANSACTION` … `COMMIT`, or `ROLLBACK` after an error |
| `manager.query('SELECT …', [value])` | Exactly this SQL |

> **Why both styles:** TypeORM is comfortable for "read this, save that". For adding up stock and reports, plain SQL is shorter, clearer and faster.

## 3.5 The shared queries, Q1 to Q12

The same twelve queries appear again and again. They are explained once here; the APIs below refer to them.

| Query | What it does | Used when |
|---|---|---|
| [Q1](#q1-user-check) | Checks the user | every request with a login |
| [Q2](#q2-transaction) | All or nothing | every save |
| [Q3](#q3-next-document-number) | Gives the next number | new document |
| [Q4](#q4-typed-number) | Takes a number typed by the user | new issue or return slip |
| [Q5](#q5-load-the-items) | Loads all items of a document | every save with lines |
| [Q6](#q6-duplicate-bill) | Looks for the same bill | receipts |
| [Q7](#q7-one-page-of-a-list) | One page of a list | every list |
| [Q8](#q8-one-document-with-its-lines) | One document with its lines | opening a document |
| [Q9](#q9-lock-and-load) | Locks, then loads | before every change |
| [Q10](#q10-write-the-document) | Writes header and lines | every save |
| [Q11](#q11-change-log) | Writes the change log | every save |
| [Q12](#q12-stock-balance) | Adds up the stock | issues, MONs, indents, reports |

### Q1 User check

```sql
SELECT … FROM app_user WHERE id = $1 LIMIT 1
```

Runs before **every** API that needs a login. The token says who you are; this query asks whether that is still true: user active, same role, same site. A user who is deactivated at 10:00 is out at 10:00 and not when the token expires in the evening. It finds the row by primary key, which is the fastest search there is.

### Q2 Transaction

```sql
START TRANSACTION;
  -- all steps of one save
COMMIT;      -- everything is stored
ROLLBACK;    -- or, after an error: nothing is stored
```

### Q3 Next document number

```sql
INSERT INTO document_counter (site_id, doc_type, last_no) VALUES ($1, $2, 1)
ON CONFLICT (site_id, doc_type)
DO UPDATE SET last_no = document_counter.last_no + 1
RETURNING last_no
```

- The first document of a site inserts a row with number 1.
- After that the row exists (`ON CONFLICT`), so it is raised by one instead.
- `RETURNING` gives back the new number in the same step. Nobody can come in between.
- The row stays locked until the transaction ends. A second user waits a moment and gets the next number.
- If the save fails, the raise is undone too. There is no gap.

```mermaid
sequenceDiagram
  participant A as Keeper A
  participant DB as document_counter
  participant B as Keeper B
  Note over DB: last_no = 119
  A->>DB: next number
  DB-->>A: 120 (row locked)
  B->>DB: next number
  Note over B,DB: B waits
  A->>DB: COMMIT
  DB-->>B: 121
```

> **Why this way:** the Excel program looked for the highest number and added 1. Two people doing that at the same moment both got 120.

### Q4 Typed number

Issue and return slips can carry the number printed on the paper slip. Two queries run:

```sql
SELECT 1 … WHERE EXISTS (SELECT 1 FROM issue WHERE site_id = $1 AND slip_no = $2) LIMIT 1

INSERT INTO document_counter (site_id, doc_type, last_no) VALUES ($1, $2, $3)
ON CONFLICT (site_id, doc_type)
DO UPDATE SET last_no = GREATEST(document_counter.last_no, EXCLUDED.last_no)
```

The first asks whether the number is used (then 409). The second raises the counter to the typed number, but never lowers it: `GREATEST` takes the larger one, and `EXCLUDED` is the row we tried to insert.

### Q5 Load the items

```sql
SELECT … FROM item WHERE code IN ($1, $2, …)
```

Loads all items of a document in **one** query. A slip with 20 lines needs one query and not 20 (that mistake has a name: the *N+1 problem*). If a code is not found, the answer is 400 with all unknown codes.

### Q6 Duplicate bill

```sql
SELECT … FROM receipt r
 WHERE r.site_id = $1 AND r.supplier_name = $2
   AND COALESCE(r.invoice_no, '') = $3
   AND COALESCE(r.challan_no, '') = $4
```

Has this supplier's bill already been entered? `COALESCE(…, '')` turns "empty" into an empty text. It is needed because in SQL `NULL = NULL` is **not** true, so two bills without a challan number would never be equal. On an edit, `AND r.id <> $5` leaves out the document itself. An index on exactly these columns makes it fast.

### Q7 One page of a list

`GET /receipts?q=trad&from=2026-04-01&to=2026-04-30` becomes:

```sql
SELECT … FROM receipt r
 WHERE r.site_id = $1
   AND r.date >= $2 AND r.date <= $3
   AND (r.supplier_name ILIKE $4 OR r.invoice_no ILIKE $4 OR r.challan_no ILIKE $4
        OR CAST(r.rv_no AS text) = $5)
 ORDER BY r.rv_no DESC LIMIT 50 OFFSET 0
-- $4 = '%trad%', $5 = 'trad'
```

- A condition is added only when its filter is used.
- The number has to match exactly: a search for 12 should not find 112 and 1200.
- A second query, `SELECT COUNT(…)`, gives the total. TypeORM leaves it out when the page itself already shows the total.
- The item lines are not loaded. That keeps lists quick.

### Q8 One document with its lines

```sql
-- first: the id of the document
SELECT DISTINCT … FROM (SELECT … FROM receipt LEFT JOIN receipt_line …
                         WHERE site_id = $1 AND rv_no = $2) … LIMIT 1
-- then: header and lines together
SELECT … FROM receipt
  LEFT JOIN receipt_line ON receipt_line.receipt_id = receipt.id
 WHERE receipt.site_id = $1 AND receipt.rv_no = $2 AND receipt.id IN (120)
 ORDER BY receipt_line.line_no ASC
```

Two queries, because `LIMIT 1` on the joined rows would cut the document after its first line. TypeORM does this by itself. The filter is always **site and number**: MRN 120 of another site is "not found".

### Q9 Lock and load

```sql
SELECT … FROM receipt WHERE site_id = $1 AND rv_no = $2 LIMIT 1 FOR UPDATE
-- then Q8: the document as it is stored now
```

Used before every change of a document. `FOR UPDATE` locks the header. If two people save at the same time, the second waits here and then sees what the first one saved.

### Q10 Write the document

```sql
-- new
INSERT INTO receipt (site_id, rv_no, date, …) VALUES (…) RETURNING id, …
INSERT INTO receipt_line (receipt_id, line_no, item_id, …) VALUES (…), (…)     -- all lines at once

-- change
DELETE FROM receipt_line WHERE receipt_id = $1
SELECT … FROM receipt WHERE id IN ($1)                      -- TypeORM compares with the stored row
SELECT id, receipt_id FROM receipt_line WHERE receipt_id = $1
INSERT INTO receipt_line (…) VALUES (…), (…)
UPDATE receipt SET remarks = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP WHERE id IN ($3)
```

On a change the old lines are deleted and all lines are written again. That is much simpler than finding out which line was added, moved or removed, and the new line ids are what the check for outdated screens needs. The `UPDATE` contains only the columns that really changed.

### Q11 Change log

```sql
INSERT INTO audit_log (username, site_id, entity, entity_id, action, before, after)
VALUES (…) RETURNING id, at
```

Who, where, what, when, and the values before and after as JSON. It runs in the **same transaction** as the change: there is no change without a log entry, and no log entry for a change that failed.

### Q12 Stock balance

This is the heart of the system. First, the four stock documents are put under each other as one list of movements (`MOVEMENTS_SQL` in `stock.service.ts`):

```sql
SELECT r.site_id, r.date, 'RECEIPT' AS kind, r.rv_no::text AS doc_no, r.supplier_name AS party,
       l.item_code, l.item_description, l.unit, l.stock_qty AS qty_in, 0 AS qty_out, l.rate, l.amount
  FROM receipt r JOIN receipt_line l ON l.receipt_id = r.id
UNION ALL
SELECT m.site_id, m.date, 'MATERIAL_OUT', …  0, l.stock_qty, …
  FROM material_out m JOIN material_out_line l ON l.material_out_id = m.id
UNION ALL
SELECT i.site_id, i.date, 'ISSUE', …  0, l.qty_issued, …
  FROM issue i JOIN issue_line l ON l.issue_id = i.id
UNION ALL
SELECT x.site_id, x.date, 'ISSUE_RETURN', …  l.qty_accepted, 0, …
  FROM issue_return x JOIN issue_return_line l ON l.issue_return_id = x.id
```

```mermaid
flowchart LR
  R["MRN"] -- "+ stock_qty" --> M["One list of movements<br/>item, date, qty_in, qty_out"]
  RT["Issue return"] -- "+ qty_accepted" --> M
  I["Issue"] -- "− qty_issued" --> M
  O["MON"] -- "− stock_qty" --> M
  M --> B["Balance =<br/>sum of qty_in − sum of qty_out"]
  class R,RT green
  class I,O red
  class M blue
  class B amber
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
```

Then the balance of one item is a simple sum:

```sql
SELECT COALESCE(SUM(qty_in), 0)::float AS qty_in, COALESCE(SUM(qty_out), 0)::float AS qty_out
  FROM ( …movements… ) mv
 WHERE site_id = $1 AND item_code = $2
```

- `UNION ALL` and not `UNION`: plain `UNION` removes equal rows, but two equal issues are two issues.
- `stock_qty` is the quantity in the stock unit, converted if the item is bought in another unit.
- A new kind of stock document has to be added here, and nowhere else. All stock figures in the program come from this one definition.

## 3.6 Login APIs

Folder `modules/auth`.

#### GET /auth/sites

**Purpose:** the sites for the drop-down on the login page. **Who:** everybody, no login needed.

```sql
SELECT id, name FROM site WHERE is_active = $1 ORDER BY name ASC
```

Only id and name are given out, because anybody can call this.

#### POST /auth/login

**Purpose:** checks user, password and site, and gives the token. **Who:** everybody.

```json
{ "username": "keeper", "password": "…", "siteId": 1 }

{ "accessToken": "eyJhbGciOi…",
  "user": { "userId": 2, "username": "keeper", "role": "USER", "siteId": 1, "siteName": "SITE A" } }
```

| Step | Query | Why |
|---|---|---|
| 1 | `SELECT … FROM app_user u LEFT JOIN site ON … WHERE LOWER(u.username) = LOWER($1)` | Finds the user; "Admin" and "admin" are the same. Only here and when changing the password is `password_hash` read |
| 2 | `SELECT … FROM site WHERE id = $1 AND is_active = $2 LIMIT 1` | The chosen site must exist and be active |
| 3 | `UPDATE app_user SET last_login_at = $1 … WHERE id IN ($2)` | Shown in the list of users |
| 4 | [Q11](#q11-change-log) with `LOGIN` | Every login is in the change log |

Between step 1 and 2, `bcrypt.compare` checks the password. A wrong name and a wrong password give the **same** message, so nobody can find out which user names exist.

#### GET /auth/me

**Purpose:** who is logged in. **Who:** login. **Query:** only [Q1](#q1-user-check); the answer comes from the token.

#### POST /auth/change-password

**Purpose:** change the own password. **Who:** login. The new password needs at least 6 characters.

```sql
SELECT …, password_hash FROM app_user WHERE id = $1                -- compare the current password
UPDATE app_user SET password_hash = $1, … WHERE id IN ($2)         -- with Q11, in one transaction
```

The change log only says "changed by the user", never the password.

#### GET /health

**Purpose:** answers `{ "status": "ok" }`, so that a tool can check whether the program runs. **Who:** everybody. **Query:** none.

## 3.7 Receipt (MRN) APIs

Folder `modules/receipts`. Tables `receipt` and `receipt_line`.

#### GET /receipts

**Purpose:** the list of MRNs, newest first. **Who:** REPORTS. **Send:** `?q=&from=&to=&page=&pageSize=`. `q` searches supplier, invoice and challan, or the exact RV number. **Query:** [Q7](#q7-one-page-of-a-list).

#### GET /receipts/:rvNo

**Purpose:** one MRN with its lines. **Who:** REPORTS. **Query:** [Q8](#q8-one-document-with-its-lines).

#### POST /receipts

**Purpose:** saves a new MRN and increases the stock. **Who:** DATA_ENTRY.

```json
{ "date": "2026-04-10", "supplierId": 1, "invoiceNo": "A-1",
  "lines": [ { "itemCode": "CEM1", "invoiceQty": 100, "acceptedQty": 100, "rate": 300 } ] }

{ "rvNo": 1, "gstType": "CGST_SGST", "grossAmount": 35400, "lines": [ { "amount": 30000, "cgstAmount": 2700, "sgstAmount": 2700, "lineTotal": 35400 } ] }
```

100 × 300 = 30,000. The item has 18% GST and the supplier is in the same state, so 9% + 9% are added.

| Step | Query | Why |
|---|---|---|
| 1 | `START TRANSACTION` | [Q2](#q2-transaction) |
| 2 | `SELECT … FROM site WHERE id = $1` | The state code decides the kind of GST |
| 3 | `SELECT … FROM supplier WHERE id = $1` | Name, GSTIN and type of the supplier |
| 4 | [Q6](#q6-duplicate-bill) | Already entered? Then `ROLLBACK` and 409 |
| 5 | [Q5](#q5-load-the-items) | Description, unit and GST % of the items |
| 6 | [Q3](#q3-next-document-number) | The RV number |
| 7 | [Q10](#q10-write-the-document) | Header and lines |
| 8 | [Q11](#q11-change-log), `COMMIT` | |

**Refused with 400:** no invoice and no challan number; the same item twice at the same rate; accepted more than the invoice quantity plus tolerance; unknown item.

**409 duplicate:** the answer contains the existing MRN. The form asks "Save anyway?" and, if yes, sends the same data with `"allowDuplicate": true`; then step 4 is skipped.

#### PUT /receipts/:rvNo

**Purpose:** changes an MRN. **Who:** DATA_ENTRY. **Send:** the complete MRN, with the `id` of every line that was already there.

| Step | Query | Why |
|---|---|---|
| 1 | `START TRANSACTION`, [Q9](#q9-lock-and-load) | Nobody else can change it now |
| 2 | site, supplier, [Q5](#q5-load-the-items) | As for a new MRN |
| 3 | [Q6](#q6-duplicate-bill), only if supplier, invoice or challan changed | |
| 4 | [Q10](#q10-write-the-document), part "change" | |
| 5 | [Q11](#q11-change-log) with the old and new values, `COMMIT` | |

**409:** a line id is unknown, so somebody else saved in between. **403:** a USER changed a locked field: date, supplier, GSTIN, gate entry, PO number, challan, item or accepted quantity.

#### DELETE /receipts/:rvNo

**Purpose:** removes a wrong MRN. **Who:** ADMIN. There is no button for it in the web app.

```sql
-- Q8, then:
DELETE FROM receipt WHERE id IN ($1)
```

The lines disappear with it (`ON DELETE CASCADE`). The complete old document is kept in the change log.

## 3.8 Issue APIs

Folder `modules/issues`. Tables `issue` and `issue_line`.

#### GET /issues

**Purpose:** list of issue slips. **Who:** REPORTS. `q` searches contractor and tower, or the exact slip number. **Query:** [Q7](#q7-one-page-of-a-list) on `issue`, `ORDER BY slip_no DESC`.

#### GET /issues/:slipNo

**Purpose:** one slip with its lines. **Who:** REPORTS. **Query:** [Q8](#q8-one-document-with-its-lines).

#### POST /issues

**Purpose:** gives material out and reduces the stock. **Who:** DATA_ENTRY.

```json
{ "slipNo": 500, "date": "2026-05-10", "issueType": "CHARGEABLE ISSUE", "contractorName": "ABC",
  "requestedBy": "RAM", "towerName": "T1", "area": "A",
  "lines": [ { "itemCode": "CEM1", "qtyIssued": 40, "rate": 310, "gstPct": 18, "handlingCharge": 100 } ] }

{ "slipNo": 500, "lines": [ { "amount": 12400, "totalAmount": 14632, "totalDebitAmount": 14732 } ], "warnings": [] }
```

| Step | Query | Why |
|---|---|---|
| 1 | `START TRANSACTION`, site | The site name is used when no location is typed |
| 2 | [Q5](#q5-load-the-items) | |
| 3 | [Q4](#q4-typed-number) if a number was typed, otherwise [Q3](#q3-next-document-number) | Slip number |
| 4 | [Q12](#q12-stock-balance), once per item | Is there enough? If not, a text is added to `warnings` |
| 5 | [Q10](#q10-write-the-document), [Q11](#q11-change-log), `COMMIT` | |

**Good to know:** too little stock does **not** stop the save; the slip is stored and `warnings` says, for example, "DSL1: issuing 5 but only 0 in stock". Rate, GST and handling are stored only for a chargeable issue. Tower and area are required.

#### PUT /issues/:slipNo

**Purpose:** changes a slip. **Who:** DATA_ENTRY. The slip number itself cannot change.

**Queries:** [Q9](#q9-lock-and-load), site, [Q5](#q5-load-the-items), [Q12](#q12-stock-balance) per item, [Q10](#q10-write-the-document), [Q11](#q11-change-log). For the stock check, the quantity already on this slip counts as available, because saving replaces it.

## 3.9 Issue return APIs

Folder `modules/issue-returns`. Tables `issue_return` and `issue_return_line`.

#### GET /issue-returns

**Purpose:** list of return slips. **Who:** REPORTS. **Query:** [Q7](#q7-one-page-of-a-list) on `issue_return`.

#### GET /issue-returns/:slipNo

**Purpose:** one return slip. **Who:** REPORTS. **Query:** [Q8](#q8-one-document-with-its-lines).

#### POST /issue-returns

**Purpose:** takes material back into the store. **Who:** DATA_ENTRY.

```json
{ "date": "2026-05-10", "returnType": "FREE ISSUE RETURN", "contractorName": "ABC", "requestedBy": "RAM",
  "towerName": "T1", "area": "A", "lines": [ { "itemCode": "CEM1", "qtyReturned": 6, "qtyAccepted": 4 } ] }
```

**Queries:** `START TRANSACTION`, site, [Q5](#q5-load-the-items), [Q3](#q3-next-document-number) or [Q4](#q4-typed-number), [Q10](#q10-write-the-document), [Q11](#q11-change-log), `COMMIT`.

Only the **accepted** quantity goes back into the stock: 6 bags came back, 4 were good, so the stock rises by 4. Accepted cannot be more than returned. No stock check is needed, because the stock only increases.

#### PUT /issue-returns/:slipNo

**Purpose:** changes a return slip. **Who:** DATA_ENTRY. **Queries:** [Q9](#q9-lock-and-load), site, [Q5](#q5-load-the-items), [Q10](#q10-write-the-document), [Q11](#q11-change-log).

## 3.10 Material out (MON) APIs

Folder `modules/material-out`. Tables `material_out` and `material_out_line`.

#### GET /material-out

**Purpose:** list of MONs. **Who:** REPORTS. `q` searches party, invoice and challan, or the exact MON number. **Query:** [Q7](#q7-one-page-of-a-list).

#### GET /material-out/:monNo

**Purpose:** one MON. **Who:** REPORTS. **Query:** [Q8](#q8-one-document-with-its-lines).

#### POST /material-out

**Purpose:** sends material away from the site. **Who:** DATA_ENTRY.

```json
{ "date": "2026-05-12", "partyName": "SITE B", "challanNo": "C1", "invoiceNo": "I1",
  "lines": [ { "itemCode": "CEM1", "qty": 14, "rate": 300 } ] }

{ "monNo": 1, "outType": "TRANSFER", "gstType": "IGST", "totalAmount": 4956, "warnings": [] }
```

| Step | Query | Why |
|---|---|---|
| 1 | `START TRANSACTION`, site | |
| 2 | `SELECT … FROM supplier WHERE name = $1` | The party must be in the supplier list. Its type decides: return to supplier, transfer to a site, or rental |
| 3 | `SELECT … FROM material_out WHERE site_id = $1 AND party_name = $2 AND invoice_no = $3 AND challan_no = $4` | The same bill twice is refused (409), without "save anyway" |
| 4 | [Q5](#q5-load-the-items), [Q3](#q3-next-document-number) | Items and MON number |
| 5 | [Q12](#q12-stock-balance) per item | Warning when short |
| 6 | [Q10](#q10-write-the-document), [Q11](#q11-change-log), `COMMIT` | |

**Good to know:** a transfer does not create an MRN at the other site. That site enters its own receipt when the material arrives.

#### PUT /material-out/:monNo

**Purpose:** changes a MON. **Who:** DATA_ENTRY; date, party, GSTIN, gate pass, challan, items and quantities only ADMIN. **Queries:** [Q9](#q9-lock-and-load), then as for a new one, without a new number.

## 3.11 Indent APIs

Folder `modules/indents`. Tables `indent` and `indent_line`.

#### GET /indents

**Purpose:** list of indents. **Who:** REPORTS. `?status=OPEN` shows one status. **Query:** [Q7](#q7-one-page-of-a-list) with `AND status = $n`.

#### GET /indents/:indentNo

**Purpose:** one indent, for example `IND-0001`. **Who:** REPORTS. **Query:** [Q8](#q8-one-document-with-its-lines).

#### POST /indents

**Purpose:** asks for material. **Who:** DATA_ENTRY.

```json
{ "date": "2026-05-20", "lines": [ { "itemCode": "CEM1", "qtyRequired": 10 } ] }

{ "indentNo": "IND-0001", "status": "OPEN", "lines": [ { "cumReceipts": 154, "cumIssues": 54, "balance": 100 } ] }
```

**Queries:** `START TRANSACTION`, [Q5](#q5-load-the-items), [Q12](#q12-stock-balance) per item, [Q3](#q3-next-document-number), [Q10](#q10-write-the-document), [Q11](#q11-change-log), `COMMIT`.

> **Why this way:** received, issued and balance are **stored** on the indent line. The approver sees next week the same figures that the store keeper saw today. This is the one place where a stock figure is kept on purpose.

#### PUT /indents/:indentNo

**Purpose:** changes an indent, only while it is OPEN (otherwise 409). **Who:** DATA_ENTRY. **Queries:** [Q9](#q9-lock-and-load), [Q5](#q5-load-the-items) and [Q12](#q12-stock-balance) for new items only, [Q10](#q10-write-the-document), [Q11](#q11-change-log).

#### PATCH /indents/:indentNo/status

**Purpose:** closes or reopens. **Who:** DATA_ENTRY and PURCHASER. **Send:** `{ "status": "CLOSED" }`.

```sql
-- Q9, then:
UPDATE indent SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id IN ($2)   -- and Q11
```

## 3.12 Purchase order APIs

Folder `modules/purchase-orders`. Tables `purchase_order`, `purchase_order_item` and `purchase_order_revision`. All for **PURCHASE** (PURCHASER and ADMIN).

#### GET /purchase-orders

**Purpose:** list of orders. `?scope=all` shows all sites. `q` searches order number, supplier and indent.

```sql
SELECT … FROM purchase_order p WHERE TRUE AND p.site_id = $1
   AND (p.po_no ILIKE $2 OR p.supplier_name ILIKE $2 OR p.indent_no ILIKE $2)
 ORDER BY p.id DESC LIMIT 50 OFFSET 0
SELECT … FROM site                    -- to show site names instead of ids
```

`WHERE TRUE` looks odd, but it lets every filter be added with `AND`, also when there is no first condition.

#### GET /purchase-orders/:id

**Purpose:** one order with totals and the amount in words, ready to print. **Queries:** [Q8](#q8-one-document-with-its-lines), then the site (GSTIN and state code for the print).

#### GET /purchase-orders/:id/revisions

**Purpose:** all saved versions: number, date, user and amount.

```sql
SELECT … FROM purchase_order_revision WHERE purchase_order_id = $1 ORDER BY rev_no DESC
```

#### GET /purchase-orders/:id/revisions/:revNo

**Purpose:** one old version exactly as it was. **Query:** the same table with `AND rev_no = $2 LIMIT 1`. The complete order is stored in the column `snapshot` as JSON (`jsonb`).

#### POST /purchase-orders

**Purpose:** creates an order and marks the indent as ORDERED.

```json
{ "orderType": "PURCHASE ORDER", "poDate": "2026-06-01", "deliveryDate": "2026-06-10", "supplierId": 1,
  "siteContactPerson": "Ram", "siteContactNo": "99999", "indentNo": "IND-0001", "indentApprovedBy": "PM",
  "items": [ { "itemCode": "CEM1", "orderQty": 10, "rate": 100, "discountPct": 5 } ] }

{ "poNo": "PO-2026-001", "revNo": 0, "totals": { "basic": 950, "cgst": 85.5, "sgst": 85.5, "igst": 0, "total": 1121 },
  "amountInWords": "One Thousand One Hundred Twenty One Rupees Only" }
```

| Step | Query | Why |
|---|---|---|
| 1 | `START TRANSACTION`, site, supplier, [Q5](#q5-load-the-items) | |
| 2 | [Q3](#q3-next-document-number) with site 0 | Order numbers run across all sites |
| 3 | `SELECT po_no FROM purchase_order WHERE split_part(po_no, '-', 3) = $1 LIMIT 1` | The third part of `PO-2026-001` is the running number. It may not be used by another type or year |
| 4 | [Q10](#q10-write-the-document) | Order and items |
| 5 | `INSERT INTO purchase_order_revision (…, snapshot)` | Complete copy: revision R0 |
| 6 | `SELECT … FROM indent WHERE site_id = $1 AND indent_no = $2` | Is there such an indent? The number may also be free text |
| 7 | `SELECT 1 … EXISTS (… purchase_order WHERE site_id = $1 AND indent_no = $2 AND is_cancelled = $3)` | Does it have a live order? |
| 8 | `UPDATE indent SET status = $1 …` | OPEN becomes ORDERED |
| 9 | [Q11](#q11-change-log) twice, `COMMIT` | For the indent and the order |

The prefix shows the type: `PO` purchase order, `WO` work order, `RO` rate contract order, `CO` composite order. The delivery date must be after the order date.

#### PUT /purchase-orders/:id

**Purpose:** changes an order = a new revision. **Send:** the complete order with the `revNo` the form was opened with; if it is no longer the newest, the answer is 409.

**Queries:** [Q9](#q9-lock-and-load) by id, site, supplier, [Q5](#q5-load-the-items), [Q10](#q10-write-the-document) with `rev_no + 1`, insert of the revision, steps 6 to 8 from above for the old and the new indent, [Q11](#q11-change-log). It works only when logged in to the site of the order, and not for a cancelled order.

#### POST /purchase-orders/:id/cancel

**Purpose:** cancels an order for good. **Send:** `{ "reason": "Not needed" }`.

```sql
-- Q9, then:
UPDATE purchase_order SET is_cancelled = $1, remarks = $2, … WHERE id IN ($3)
-- steps 6 to 8: if no live order is left, the indent goes back to OPEN
```

Orders are never deleted: the supplier may still have the paper.

## 3.13 Rental APIs

Folder `modules/rentals`. Table `rental_transaction`. Hired material (props, plates, scaffolding) is not part of the stock; it belongs to the vendor.

#### GET /rentals

**Purpose:** list of movements. **Who:** REPORTS. `?vendor=` shows one vendor. **Query:** [Q7](#q7-one-page-of-a-list), `ORDER BY received_date DESC, id DESC`.

#### GET /rentals/options

**Purpose:** suggestions for the form: vendors, items and units used before. **Who:** REPORTS.

```sql
SELECT DISTINCT vendor_name AS value FROM rental_transaction WHERE site_id = $1 ORDER BY 1
-- the same for item_name and uom
```

`DISTINCT` gives each value once. The three queries are started together.

#### GET /rentals/:id

**Purpose:** one entry. **Who:** REPORTS. **Query:** `SELECT … FROM rental_transaction WHERE site_id = $1 AND id = $2 LIMIT 1`.

#### POST /rentals

**Purpose:** hired material came (`RECEIVED`) or went back (`RETURNED`). **Who:** DATA_ENTRY.

```json
{ "transType": "RECEIVED", "vendorName": "JAI TIMBER", "invoiceNo": "1", "invoiceDate": "2026-04-01",
  "receivedDate": "2026-04-01", "itemName": "PROP", "uom": "NOS", "qty": 100, "rentPerMonthPerPiece": 30 }
```

**Queries:** `START TRANSACTION`, site, `INSERT INTO rental_transaction`, [Q11](#q11-change-log), and then the quantity still on hire:

```sql
SELECT COALESCE(SUM(CASE WHEN trans_type = 'RETURNED' THEN -qty_accepted ELSE qty_accepted END), 0)::float AS "onHire"
  FROM rental_transaction WHERE site_id = $1 AND vendor_name = $2 AND item_name = $3
```

Returned quantities count as minus. If the result is below zero, more went back than ever came, and a warning is returned.

#### PUT /rentals/:id

**Purpose:** changes an entry. **Who:** DATA_ENTRY. **Queries:** load, `UPDATE rental_transaction`, [Q11](#q11-change-log), quantity on hire.

#### DELETE /rentals/:id

**Purpose:** removes an entry. **Who:** ADMIN. **Queries:** load, `DELETE FROM rental_transaction WHERE id IN ($1)`, [Q11](#q11-change-log) with the old entry.

## 3.14 Stock APIs

Folder `modules/stock`. **Who:** REPORTS, unless noted. No table of its own: everything is added up from the movements of [Q12](#q12-stock-balance), written as `( …movements… )` below.

#### GET /stock

**Purpose:** stock of all items as on a date. **Send:** `?asOn=2026-05-31&q=cem&scope=all`. `scope=all` (every site) is ignored for a USER.

```sql
SELECT mv.item_code,
       MAX(COALESCE(it.description, mv.item_description)) AS item_description,
       SUM(CASE WHEN kind = 'RECEIPT'      THEN qty_in  ELSE 0 END)::float AS received,
       SUM(CASE WHEN kind = 'MATERIAL_OUT' THEN qty_out ELSE 0 END)::float AS material_out,
       SUM(CASE WHEN kind = 'ISSUE'        THEN qty_out ELSE 0 END)::float AS issued,
       SUM(CASE WHEN kind = 'ISSUE_RETURN' THEN qty_in  ELSE 0 END)::float AS returned
  FROM ( …movements… ) mv
  LEFT JOIN item it ON it.code = mv.item_code
 WHERE mv.date <= $1 AND site_id = $2
 GROUP BY mv.item_code
 ORDER BY 2
```

- `GROUP BY` makes one row per item; each `SUM(CASE …)` fills one column.
- `date <= $1` is the whole secret of "as on": later movements are left out.
- `LEFT JOIN` keeps items that are missing in the item master. Their description then comes from the document.
- `MAX` picks one text, because old documents spell the same item differently.

#### GET /stock/dashboard

**Purpose:** the five totals of the start page.

```sql
SELECT COALESCE(SUM(qty_in), 0)::float AS total_in, COALESCE(SUM(qty_out), 0)::float AS total_out,
       COALESCE(SUM(CASE WHEN kind = 'RECEIPT' THEN amount ELSE 0 END), 0)::float AS receipt_value,
       COUNT(DISTINCT item_code)::int AS items
  FROM ( …movements… ) mv WHERE site_id = $1
```

`COUNT(DISTINCT …)` counts each item once, however often it moved.

#### GET /stock/item/:code

**Purpose:** in, out and balance of one item. The issue form calls it for every line. **Query:** [Q12](#q12-stock-balance). **Answer:** `{ "itemCode": "CEM1", "cumIn": 104, "cumOut": 54, "balance": 50 }`.

#### GET /stock/item/:code/ledger

**Purpose:** every movement of an item in a period, with running balance. **Send:** `?from=2026-04-01&to=2026-06-30`.

```sql
-- 1. everything before the period = opening balance
SELECT COALESCE(SUM(qty_in - qty_out), 0)::float AS opening
  FROM ( …movements… ) mv WHERE site_id = $1 AND item_code = $2 AND date < $3

-- 2. the movements of the period
SELECT to_char(date, 'YYYY-MM-DD') AS date, kind, doc_no, party, qty_in::float, qty_out::float
  FROM ( …movements… ) mv
 WHERE site_id = $1 AND item_code = $2 AND date BETWEEN $3 AND $4
 ORDER BY date, CASE kind WHEN 'RECEIPT' THEN 0 WHEN 'ISSUE_RETURN' THEN 1 ELSE 2 END, doc_no
```

On the same day, material comes in before it goes out. Otherwise the balance could drop below zero for no reason. The running balance itself is added up in TypeScript, line by line.

#### GET /stock/item/:code/all-sites

**Purpose:** where is this item available? **Who:** PURCHASER, VIEWER, ADMIN.

```sql
SELECT s.name AS site, COALESCE(SUM(qty_in - qty_out), 0)::float AS balance
  FROM ( …movements… ) mv JOIN site s ON s.id = mv.site_id
 WHERE item_code = $1 GROUP BY s.name ORDER BY s.name
```

This query has no site filter on purpose. A purchaser can move material from another site instead of buying it.

## 3.15 Report APIs

Folder `modules/reports`. Two routes serve twelve reports.

#### GET /reports/:name

**Purpose:** any report except the rate ledger. **Who:** REPORTS. With `&format=xlsx` the same report comes as an Excel file.

```json
{ "title": "MATERIAL ON HIRE", "subtitle": "SITE A - as on 30-04-2026",
  "columns": [ { "key": "item", "label": "Item" }, { "key": "total", "label": "Total", "type": "qty" } ],
  "rows": [ { "item": "PROP", "total": 60 } ], "totals": null, "notes": [] }
```

> **Why this way:** screen, paper and Excel are drawn from this one shape. They always show the same figures.

```mermaid
flowchart TB
  A["GET /reports/diesel<br/>?month=2026-05"] --> B["runReport()<br/>picks by name"]
  B --> S["stock-reports"] & P["purchase-reports"] & C["contractor-reports"] & R["rental-reports"]
  S & P & C & R --> Q["SQL"] --> M["makeReport()<br/>title, columns, rows, totals"]
  M --> J["JSON<br/>screen and paper"]
  M --> X["reportToXlsx()<br/>Excel file"]
  class A,B blue
  class S,P,C,R amber
  class Q,M navy
  class J,X green
  classDef navy fill:#1e3a5f,stroke:#0f2540,color:#ffffff
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
```

**`monthly-stock`** `?month=2026-05`: the statement at the end of the month.

```sql
WITH mv AS (
  SELECT l.item_code, …, r.date, 'R' AS kind, l.stock_qty AS qty, l.accepted_qty * l.rate AS amount
    FROM receipt r JOIN receipt_line l ON l.receipt_id = r.id
   WHERE r.site_id = $1 AND r.date <= $3
  UNION ALL
  SELECT m.item_code, …, m.date, m.kind, m.qty_in + m.qty_out, 0
    FROM ( …movements… ) m WHERE m.kind <> 'RECEIPT' AND m.site_id = $1 AND m.date <= $3
)
SELECT mv.item_code AS "itemCode", …,
       COALESCE(SUM(qty) FILTER (WHERE kind = 'R' AND date <  $2), 0)::float AS "prevQty",
       COALESCE(SUM(qty) FILTER (WHERE kind = 'R' AND date >= $2), 0)::float AS "monthQty",
       COALESCE(SUM(qty) FILTER (WHERE kind = 'ISSUE'), 0)::float            AS issued, …
  FROM mv LEFT JOIN item it ON it.code = mv.item_code
 GROUP BY mv.item_code ORDER BY 4 NULLS LAST, 2
```

`$2` is the first and `$3` the last day of the month. `WITH` gives a query a name, so the second part reads easily. `FILTER` splits the receipts into "till last month" and "this month" in one pass. Receipts are valued at accepted quantity × rate, before discount and GST, as in the old report. TypeScript then adds the theoretical stock and the average rate.

**`cumulative-receipt`** `?month=`: quantity, amount, CGST, SGST, IGST and gross, each for "till last month", "this month" and "total". It is one `JOIN` of receipt and lines with 18 sums of the form `SUM(l.amount) FILTER (WHERE r.date < $2)`. The code builds them from a list of 6 columns × 3 periods.

**`vendor-ledger`** `?supplier=&from=&to=`: every receipt line of a supplier.

```sql
  FROM receipt r JOIN receipt_line l ON l.receipt_id = r.id
 WHERE r.site_id = $1 AND r.date BETWEEN $2 AND $3
   AND (r.supplier_name = $4 OR r.supplier_id = (SELECT id FROM supplier WHERE name = $4))
 ORDER BY r.date, r.rv_no, l.line_no
```

The second part of the `OR` also finds receipts that were saved under an older name of the same supplier.

**`contractor-ledger`** `?contractor=&from=&to=`: per item what a contractor took, returned and owes.

```sql
SELECT COALESCE(contractor_name, 'NOT MENTIONED') AS contractor, item_code AS "itemCode",
       SUM(issued)::float AS issued, SUM(returned)::float AS returned, SUM(issued - returned)::float AS balance,
       SUM(debit)::float AS debit, SUM(credit)::float AS credit, SUM(debit - credit)::float AS net
  FROM ( …issues UNION ALL returns… ) x
 WHERE site_id = $1 AND date BETWEEN $2 AND $3
   AND ($4::text IS NULL OR contractor_name = $4)
 GROUP BY 1, 2 ORDER BY 1, 3
```

`($4 IS NULL OR …)` makes a filter optional: without a contractor, all are shown. `CONTRACTOR_SQL` is a small list of movements with issues (debit) and returns (credit) only.

**`contractor-detail`** `?contractor=&from=&to=`: the same list without `GROUP BY`: each slip, by date.

**`contractor-monthly`** `?contractor=&from=&to=`: issued and returned per month, at most 24 months.

```sql
SELECT …, MAX(item_description) OVER (PARTITION BY contractor_name, item_code) AS item,
       to_char(date, 'YYYY-MM') AS month, issued::float, returned::float
```

`OVER (PARTITION BY …)` is a *window function*: it looks at the whole group but keeps every row. Here it gives all rows of an item the same spelling. The function `crosstab()` then turns months into columns.

**`diesel`** `?month=`: diesel per day and vehicle.

```sql
SELECT …, COALESCE(i.vehicle_machine_no, i.tower_name) AS vehicle, mv.kind
  FROM ( …movements… ) mv
  LEFT JOIN issue i ON mv.kind = 'ISSUE' AND i.site_id = mv.site_id AND i.slip_no::text = mv.doc_no
 WHERE mv.site_id = $1 AND mv.item_description = 'DIESEL' AND mv.date <= $2
```

The list of movements does not know the vehicle, so the issue slip is joined again. Slips without a vehicle use the tower, where the store used to write "JCB" or "DG SET". Everything before the month becomes the opening stock.

**`rent`** `?vendor=&from=&to=`: reads all movements of the vendor up to the end date, `ORDER BY 1, 2, received_date, id`. The rent is calculated in TypeScript ([4.11](#411-rentals-hired-material)), because each step depends on the one before.

**`on-hire`** `?asOn=`: `SUM(CASE WHEN trans_type = 'RETURNED' THEN -qty_accepted ELSE qty_accepted END)` with `GROUP BY` vendor, item and unit; one column per vendor.

**`stock`** and **`item-ledger`**: the queries of `GET /stock` and the ledger, here for the Excel file.

#### GET /reports/rate-ledger

**Purpose:** what did we pay for this item, at all sites? **Who:** PURCHASE. **Send:** `?item=CEM1&from=&to=`.

```sql
SELECT …, s.name AS site, r.supplier_name AS supplier, l.rate::float AS rate,
       ROUND(l.rate * (1 - l.discount_pct / 100), 4)::float AS "netRate"
  FROM receipt r JOIN receipt_line l ON l.receipt_id = r.id JOIN site s ON s.id = r.site_id
 WHERE l.item_code = $1 AND r.date BETWEEN $2 AND $3
 ORDER BY r.date DESC, r.rv_no DESC
```

It has its own route because it shows prices of all sites, which only purchasers may see.

## 3.16 Master APIs

Masters are **never deleted**, only made inactive, because old documents refer to them.

### Items (`modules/items`)

#### GET /items

**Purpose:** search and list. **Who:** login. `active=1` leaves out inactive items.

```sql
SELECT … FROM item
 WHERE (code ILIKE $1 AND is_active = $2) OR (description ILIKE $3 AND is_active = $4)
 ORDER BY description ASC LIMIT 50 OFFSET 0
```

#### GET /items/by-code/:code

**Purpose:** one item by its code. **Who:** login. **Query:** `SELECT … FROM item WHERE code = $1 LIMIT 1`.

#### POST /items

**Purpose:** new item. **Who:** ADMIN. **Send:** `{ "code": "CEM1", "description": "CEMENT", "unit": "BAGS", "gstRate": 18 }`.

**Queries:** does the code exist (`EXISTS`, then 409)? `INSERT INTO item`, [Q11](#q11-change-log).

#### PATCH /items/:id

**Purpose:** changes an item. **Who:** ADMIN. **Queries:** load, `UPDATE item`, [Q11](#q11-change-log), load again.

The **code cannot be changed**: documents and stock are linked by it. A new code would cut the item off from its history.

### Suppliers (`modules/suppliers`)

#### GET /suppliers

**Purpose:** search in name and GSTIN. **Who:** login. **Query:** like `GET /items`, with `name` and `gstin`, `ORDER BY name`.

#### GET /suppliers/:id

**Purpose:** one supplier. **Who:** login. **Query:** `SELECT … FROM supplier WHERE id = $1 LIMIT 1`.

#### POST /suppliers

**Purpose:** new supplier. **Who:** ADMIN. The type is SUPPLIER, CASH, SITE or RENTAL.

```sql
SELECT 1 … EXISTS (SELECT 1 FROM supplier WHERE name  = $1 AND id != $2)      -- name free?
SELECT 1 … EXISTS (SELECT 1 FROM supplier WHERE gstin = $1 AND id != $2)      -- GSTIN free?
INSERT INTO supplier (…) VALUES (…)                                           -- and Q11
```

The format of the GSTIN is checked, and its first two digits become the state code.

#### PATCH /suppliers/:id

**Purpose:** changes a supplier. **Who:** ADMIN. **Queries:** load; the two checks, only for what changed; `UPDATE supplier`; [Q11](#q11-change-log); load again.

### Sites (`modules/sites`)

#### GET /sites

**Purpose:** all sites. **Who:** login. **Query:** `SELECT … FROM site ORDER BY name ASC`.

#### GET /sites/:id

**Purpose:** one site, with addresses for a purchase order. **Who:** login. **Query:** by id.

#### POST /sites

**Purpose:** new site. **Who:** ADMIN. The two-digit state code decides between CGST + SGST and IGST, and must fit the GSTIN. **Queries:** is the name free? `INSERT INTO site`, [Q11](#q11-change-log).

#### PATCH /sites/:id

**Purpose:** changes a site. **Who:** ADMIN. **Queries:** load, name free?, `UPDATE site`, [Q11](#q11-change-log). You cannot make the site inactive that you are logged in to.

### Contractors, staff and vehicles (`modules/site-masters`)

Three lists of the working site with one shared service: `SiteMastersService` gets the entity (`Contractor`, `Staff` or `Vehicle`) as a parameter.

#### GET /contractors

#### GET /staff

#### GET /vehicles

**Purpose:** the list of this site; `?all=1` also inactive ones. **Who:** login.

```sql
SELECT … FROM contractor WHERE site_id = $1 AND is_active = $2 ORDER BY name ASC
```

#### POST /contractors

#### POST /staff

#### POST /vehicles

**Purpose:** new entry. **Who:** DATA_ENTRY.

```sql
SELECT 1 … EXISTS (SELECT 1 FROM contractor WHERE site_id = $1 AND name = $2 AND id != $3)
INSERT INTO contractor (…) VALUES (…)       -- and Q11
```

The name is unique **per site**: two sites can both have a contractor ABC.

#### PATCH /contractors/:id

#### PATCH /staff/:id

#### PATCH /vehicles/:id

**Purpose:** changes an entry or makes it inactive. **Who:** DATA_ENTRY. **Queries:** load with `id` **and** `site_id` (otherwise 404), name free?, `UPDATE`, [Q11](#q11-change-log).

### Drop-down lists (`modules/lookups`)

#### GET /lookups

**Purpose:** the values of one list. **Who:** login. **Send:** `?category=UNIT`.

```sql
SELECT … FROM lookup
 WHERE (category = $1 AND site_id = 0 AND is_active = true)
    OR (category = $1 AND site_id = $2 AND is_active = true)
 ORDER BY sort_order ASC, value ASC
```

`site_id = 0` means "for all sites". Only towers belong to one site.

#### GET /lookups/categories

**Purpose:** the names of the 15 lists. **Who:** login. **Query:** only [Q1](#q1-user-check); the names are fixed in the code.

#### POST /lookups

**Purpose:** adds a value. **Who:** ADMIN. **Queries:** `SELECT … FROM lookup WHERE category = $1 AND value = $2 AND site_id = $3`; then `INSERT`, or `UPDATE … is_active` if the value was removed before; [Q11](#q11-change-log).

#### DELETE /lookups/:id

**Purpose:** removes a value from the list. **Who:** ADMIN. **Query:** `UPDATE lookup SET is_active = $1 WHERE id IN ($2)`. It is only hidden; old documents keep their text.

## 3.17 Administration and file APIs

### Users (`modules/users`)

#### GET /users

**Purpose:** all users. **Who:** ADMIN.

```sql
SELECT … FROM app_user LEFT JOIN site ON site.id = app_user.site_id ORDER BY username ASC
```

`password_hash` is marked `select: false` in the entity, so it is never read by accident and never sent.

#### POST /users

**Purpose:** new user. **Who:** ADMIN. **Send:** `{ "username": "ravi", "password": "…", "role": "USER", "siteId": 1 }`.

**Queries:** `EXISTS (… WHERE LOWER(username) = LOWER($1))`, `INSERT INTO app_user`, [Q11](#q11-change-log) without the password, load again. A USER needs a site.

#### PATCH /users/:id

**Purpose:** new password, role, site, expiry date, or deactivate. **Who:** ADMIN. **Queries:** load, `UPDATE app_user` with only the fields that were sent, [Q11](#q11-change-log), load again. Nobody can deactivate themselves or change their own role; otherwise the last admin could lock everybody out.

### Change log (`modules/audit`)

#### GET /audit

**Purpose:** who changed what. **Who:** ADMIN. **Send:** `?entity=receipt&action=UPDATE&siteId=1&from=&to=&q=`.

```sql
SELECT id, at, username, site_id, entity, entity_id, action FROM audit_log a
 WHERE TRUE AND a.entity = $1
   AND (a.at AT TIME ZONE 'Asia/Kolkata')::date >= $2
   AND (a.username ILIKE $3 OR a.after::text ILIKE $3 OR a.before::text ILIKE $3)
 ORDER BY id DESC LIMIT 50 OFFSET 0
```

- Times are stored in UTC. `AT TIME ZONE` turns them into Indian time; an entry at 01:00 in India must count for that day and not for the day before.
- `after::text ILIKE` searches inside the stored values.
- `before` and `after` are not in the list, because they can be large.

#### GET /audit/:id

**Purpose:** one entry with the values before and after. **Who:** ADMIN. **Query:** by id.

### Scanned bills (`modules/attachments`)

The files are in the `uploads` folder; the table `attachment` only knows their names.

#### GET /attachments

**Purpose:** the files of one document. **Who:** REPORTS. **Send:** `?entity=receipt&entityId=120`.

```sql
SELECT 1 FROM "receipt" WHERE id = $1 AND site_id = $2                     -- is it a document of my site?
SELECT … FROM attachment WHERE entity = $1 AND entity_id = $2 ORDER BY id ASC
```

The table name comes from a fixed list of seven names, never from the user.

#### POST /attachments

**Purpose:** adds a file. **Who:** USER and ADMIN; on purchase orders PURCHASER and ADMIN. PDF, JPG or PNG, at most 10 MB. The kind of file is read from its content, not from its name: a program renamed to `bill.pdf` is refused.

**Queries:** document of my site?, then the file is written under a random name, then `INSERT INTO attachment` and [Q11](#q11-change-log) in one transaction. If the database refuses, the file is removed again.

#### GET /attachments/:id/file

**Purpose:** downloads the file. **Who:** REPORTS. **Queries:** load by id, then: document of my site?

#### DELETE /attachments/:id

**Purpose:** removes a file. **Who:** ADMIN. **Queries:** load, document of my site?, `DELETE FROM attachment WHERE id IN ($1)`, [Q11](#q11-change-log). Then the file itself is deleted.

## 3.18 Business calculations

All in `src/common/calc`, as **pure functions**: the same input always gives the same result, and no database is needed. That makes them easy to test.

| Rule | Function | Formula |
|---|---|---|
| Kind of GST | `decideGstType` | First two digits of the supplier's GSTIN = state code of the site, or supplier is "CASH": half CGST, half SGST. Otherwise IGST |
| Billed quantity | `billableQty` | accepted + tolerance % of the invoice quantity ≥ invoice quantity: bill the invoice quantity. Otherwise bill the accepted quantity |
| Line of an MRN or MON | `calcLine` | amount = (rate − discount) × billed quantity; tax on the amount; total = amount + tax |
| Total of an MRN | `build` in the service | sum of the lines + TCS |
| Stock quantity | `toStockQty` | quantity × conversion2 ÷ conversion1, if both are set. **Still to be confirmed by the business** |
| Chargeable issue | `calcIssueLine` | rate × quantity + GST + handling (no GST on handling) |
| Shortage | `stockShortages` | adds up the item over all lines, then compares with the stock |
| Rent | `rentStatement` | monthly rent ÷ 30 × quantity × days, for each stretch between two movements |
| Totals of an order | `poTotals` | SGST = GST − CGST, so that both halves always add up exactly |
| Amount in words | `amountInWords` | with lakh and crore |

```mermaid
flowchart TB
  A["Invoice 100<br/>Accepted 98<br/>Tolerance 2%"] --> B{"98 + 2 ≥ 100?"}
  B -- yes --> C["Billed: 100"] --> D["100 × ₹300<br/>= ₹30,000"]
  D --> E{"Same state?"}
  E -- yes --> F["CGST 9% ₹2,700<br/>SGST 9% ₹2,700"]
  E -- no --> G["IGST 18% ₹5,400"]
  F & G --> H["Total ₹35,400"]
  A -. "in any case" .-> S["Stock + 98"]
  class A navy
  class B,E amber
  class C,D,F,G blue
  class H,S green
  classDef navy fill:#1e3a5f,stroke:#0f2540,color:#ffffff
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
```

The formulas with their source in the old program and the open questions are in [`BUSINESS_RULES.md`](BUSINESS_RULES.md).

## 3.19 Speed and tests

Best of five runs on the development PC with the real data of one site (4,619 MRNs and 4,745 issue slips), without the network:

| Query | Time |
|---|---|
| Balance of one item | 9 ms |
| One MRN | 9 ms |
| One page of a list | 10 ms |
| Item ledger | 17 ms |
| Contractor ledger, all contractors | 71 ms |
| Monthly stock | 90 ms |
| Dashboard | 110 ms |
| Cumulative receipt | 126 ms |
| Stock of all items | 136 ms |

One of the 11 sites is imported so far. If the stock report becomes slow later, a materialised view of the movements is the next step; the APIs would stay the same.

| Tests | What they check |
|---|---|
| `npm test` (41) | Calculations, what a USER may change, report rows, kinds of files |
| `npm run test:e2e` (19) | The real API: login, roles, separation of sites, numbering at the same moment, stock, orders with revisions, every report, files, change log |

---

# 4. How the work flows

This section describes the daily work: who does what, in which order, on which screen, and what the program does behind it. Each flow has the same parts: **goal**, **who**, **steps**, **behind the screen** and **mistakes to avoid**.

## 4.1 The whole process

```mermaid
flowchart TB
  A["1 Indent<br/>the site asks for material"] --> B["2 Purchase order<br/>the office orders it"]
  B --> C["3 Receipt, MRN<br/>the material arrives"]
  C --> S[("Stock")]
  S --> D["4 Issue<br/>a contractor takes it"]
  D --> E["5 Issue return<br/>the rest comes back"]
  E --> S
  S --> F["6 Material out, MON<br/>to a supplier or another site"]
  S --> R["7 Reports<br/>stock, ledgers, month end"]
  H["Rentals<br/>hired material, kept apart"] --> R
  class A,B blue
  class C,E green
  class D,F red
  class S navy
  class R amber
  class H grey
  classDef navy fill:#1e3a5f,stroke:#0f2540,color:#ffffff
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
  classDef grey fill:#f1f5f9,stroke:#94a3b8,color:#0f172a
```

| Step | Who | Screen | Stock |
|---|---|---|---|
| 1 Indent | Store keeper | **Indents** | no change |
| 2 Purchase order | Purchaser | **Purchase orders** | no change |
| 3 Receipt (MRN) | Store keeper | **Receipts (MRN)** | **+** |
| 4 Issue | Store keeper | **Issues** | **−** |
| 5 Issue return | Store keeper | **Returns** | **+** |
| 6 Material out (MON) | Store keeper | **Material out (MON)** | **−** |
| 7 Reports | everybody | group **Reports** in the menu | reads only |
| Rentals | Store keeper | **Rentals** | separate |

> **In simple words:** an indent is a wish, an order is a promise, a receipt is a fact. Only facts change the stock.

Steps 1 and 2 can be left out. Material bought for cash at the corner shop starts at step 3.

### Who may do what

| | USER<br/>(store keeper) | VIEWER | PURCHASER | ADMIN |
|---|:-:|:-:|:-:|:-:|
| See documents, stock and reports | yes | yes | yes | yes |
| Enter receipts, issues, returns, MONs, rentals, indents | yes | – | – | yes |
| Purchase orders, rate ledger | – | – | yes | yes |
| Stock of all sites | – | yes | yes | yes |
| Contractors, staff, vehicles | yes | – | – | yes |
| Items, suppliers, sites, lists | – | – | – | yes |
| Users, change log, deleting | – | – | – | yes |

## 4.2 First set-up

**Goal:** the program is ready for its first document. **Who:** ADMIN, once.

```mermaid
flowchart LR
  A["Log in as admin,<br/>change the password"] --> B["Sites<br/>state code, GSTIN"]
  B --> C["Lists<br/>units, towers"]
  C --> D["Items<br/>code, unit, GST %"]
  D --> E["Suppliers<br/>GSTIN, type"]
  E --> F["Contractors, staff,<br/>vehicles per site"]
  F --> G["Users<br/>role and site"]
  class A red
  class B,C,D,E,F blue
  class G green
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
```

1. Log in as `admin` and change the password at once: user menu, **Change password**.
2. **Sites:** check state code and GSTIN. The state code decides later between CGST + SGST and IGST.
3. **Lists:** units, groups, purposes, and the towers of each site.
4. **Items:** code, description, unit and GST %. Think about the code; it can never be changed.
5. **Suppliers:** with GSTIN and the right **type**. To send material to another site, that site must be here too, with type SITE.
6. **Contractors**, **Staff** and **Vehicles:** choose the site when logging in, then enter them. Store keepers can do this too.
7. **Users:** one login per person, never a shared one. The change log is only useful when it names real people.

**Why this order:** each step uses the one before it. A user needs a site; an item needs a unit.

## 4.3 Login and logout

**Goal:** the program knows who is working and at which site.

```mermaid
sequenceDiagram
  actor U as User
  participant W as Login page
  participant A as Backend
  participant D as Database
  W->>A: GET /auth/sites
  A-->>W: list of sites
  U->>W: site, user, password
  W->>A: POST /auth/login
  A->>D: find user (capital letters do not matter)
  A->>A: compare password with bcrypt
  A->>A: active? not expired? allowed at this site?
  A->>D: last login, change log
  A-->>W: token (8 hours)
  W->>W: keep token in the browser
  W-->>U: dashboard
```

1. Choose the **site**, enter **user name** and **password**, press **Log in**.
2. A USER can only log in to their own site. Everybody else can choose any active site.
3. To work at another site: log out and log in again with that site.

**Logged out automatically when** nothing was touched for 10 minutes, 8 hours have passed, or an admin deactivated the user. Closing the tab does **not** log out: press **Log out** on a shared PC.

> **Careful:** always look at the site name at the top before entering a document. The document belongs to that site and cannot be moved. All tabs of the browser share one login.

## 4.4 Indent: ask for material

**Goal:** the office learns what the site needs. **Who:** USER, ADMIN.

```mermaid
stateDiagram-v2
  direction TB
  [*] --> OPEN: Save indent
  OPEN --> ORDERED: order saved with this indent
  ORDERED --> OPEN: order cancelled
  OPEN --> CLOSED: Close indent
  ORDERED --> CLOSED: Close indent
  CLOSED --> OPEN: Reopen
```

1. Open **Indents** and press **New**.
2. Choose the items and enter the quantity needed. Received, issued and balance appear by themselves.
3. Press **Save indent**. The indent gets a number such as `IND-0001`.
4. Print it and have it approved. The approval happens on paper.

**Behind the screen:** `POST /indents`. The stock figures are stored with the indent, so the approver sees what the store keeper saw.

**Mistakes to avoid**

- Changing works only while the indent is OPEN. After that the order counts.
- The program does not close an indent when the material arrives. Press **Close indent** when everything is there.

## 4.5 Purchase order: buy it

**Goal:** a correct order for the supplier, with every version kept. **Who:** PURCHASER, ADMIN.

```mermaid
flowchart TB
  A["Open the indent,<br/>press Make purchase order"] --> B["Supplier, dates,<br/>contact, rates, terms"]
  B --> C["Save order"] --> D["PO-2026-001, version R0<br/>indent becomes ORDERED"]
  D --> E["Print, sign, send"]
  E --> F{"Does something<br/>change?"}
  F -- "price or quantity" --> G["Edit,<br/>Save new revision"] --> H["R1, R2, …<br/>old versions stay"] --> E
  F -- "not needed any more" --> I["Cancel order<br/>with a reason"] --> J["CANCELLED for good<br/>indent becomes OPEN"]
  F -- no --> K["Wait for delivery"]
  class A,B blue
  class C,G amber
  class D,H,K green
  class I,J red
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
```

1. Open the indent and press **Make purchase order**. Items and quantities are copied. Or press **New** under **Purchase orders** for an order without an indent.
2. Choose the type: purchase order, work order, rate contract or composite order. It cannot be changed later.
3. Choose the supplier, enter the dates, the contact at the site, the rates and the terms.
4. Press **Save order**, then **Print**. The amount in words is written for you.
5. To change it later, open and edit it and press **Save new revision**.

**Behind the screen:** `POST /purchase-orders` stores the order, a full copy as revision R0, and the new status of the indent, all in one transaction.

**Mistakes to avoid**

- The delivery date must be after the order date.
- An order can only be edited while logged in to its own site.
- "Changed by someone else": open the order again and repeat your change on the newest version.
- Cancelling cannot be undone.

## 4.6 Receipt: material arrives

**Goal:** what arrived is in the stock, with the right value. **Who:** USER, ADMIN.

```mermaid
flowchart TB
  A["Truck at the gate"] --> B["Count and check<br/>the material"]
  B --> C["Receipts, New<br/>supplier, invoice, challan, PO no."]
  C --> D["For each item: invoice qty,<br/>accepted qty, rate"]
  D --> E["Save MRN"]
  E --> F{"Bill entered<br/>before?"}
  F -- "yes" --> G{"Save anyway?"}
  G -- "no" --> H["Look at the<br/>existing MRN"]
  G -- "yes" --> I
  F -- "no" --> I["RV number is given,<br/>stock goes up"]
  I --> J["Attach a scan<br/>of the bill"]
  J --> K["Print and sign"]
  class A navy
  class B,C,D blue
  class E,F,G amber
  class H red
  class I,J,K green
  classDef navy fill:#1e3a5f,stroke:#0f2540,color:#ffffff
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
```

1. **Count first**, then type. The accepted quantity is what is good and really there.
2. Open **Receipts (MRN)** and press **New**. Choose the supplier; GSTIN and the kind of GST follow.
3. Enter the invoice number or the challan number. At least one is needed.
4. For each item enter invoice quantity, accepted quantity, rate and, if any, discount and tolerance.
5. Compare the total at the bottom with the paper bill.
6. Press **Save MRN**, then **Attach a scan** and **Print**.

> **Example:** 100 bags on the bill, 98 good, tolerance 2%. The stock rises by **98**, but 100 are paid, because 2 bags are within the tolerance. With a tolerance of 0%, 98 would be paid.

**Behind the screen:** `POST /receipts`, step by step in [3.7](#37-receipt-mrn-apis).

**Mistakes to avoid**

- The accepted quantity cannot be more than the invoice quantity plus the tolerance.
- The same item may be entered twice only with different rates.
- The PO number is a text for reference. The program does not compare the MRN with the order.
- A USER cannot correct quantity, item, supplier or date after saving. Check before you save.

## 4.7 Issue: give material out

**Goal:** it is known who took what, for which place, and whether they pay. **Who:** USER, ADMIN.

```mermaid
flowchart TB
  A["Contractor brings<br/>a request"] --> B["Issues, New<br/>contractor, tower, area, requested by"]
  B --> C{"Does the<br/>contractor pay?"}
  C -- "no" --> D["FREE ISSUE<br/>quantity only"]
  C -- "yes" --> E["CHARGEABLE ISSUE<br/>rate, GST, handling"]
  D & E --> F["Choose items.<br/>The form shows what is in stock"]
  F --> G["Save issue"]
  G --> H{"Enough<br/>in stock?"}
  H -- "yes" --> I["Slip number,<br/>stock goes down"]
  H -- "no" --> J["Saved too,<br/>with a warning"] --> K["Find the missing<br/>receipt"]
  I --> L["Print, sign,<br/>hand over"]
  class A navy
  class B,D,E,F blue
  class C,G,H amber
  class I,L green
  class J,K red
  classDef navy fill:#1e3a5f,stroke:#0f2540,color:#ffffff
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
```

1. Open **Issues** and press **New**.
2. Slip number: type the number of the paper slip, or leave it empty for the next one.
3. Choose free or chargeable; contractor, requested by, tower and area.
4. Choose the items. The form shows the balance next to each. Enter the quantity.
5. Press **Save issue**. Read the warning, if there is one.

> **Why a warning and not a stop:** the material has often left the store already and the receipt is entered later. If the program refused, the issue would not be written down at all. A negative stock shows that a receipt is missing.

**Behind the screen:** `POST /issues`. A chargeable issue counts as **debit** in the contractor ledger.

**Mistakes to avoid**

- For diesel, always enter the vehicle. The diesel report lists by vehicle.
- Do not enter a missing receipt as a negative issue. Enter the receipt.

## 4.8 Issue return: material comes back

**Goal:** good material is back in stock and the contractor gets credit. **Who:** USER, ADMIN.

```mermaid
flowchart TB
  A["Contractor returns<br/>6 bags"] --> B["Check them"]
  B --> C["Returns, New<br/>returned 6, accepted 4"]
  C --> D["Save return"]
  D --> E["Stock + 4"]
  D --> F["Credit for 4,<br/>if chargeable"]
  B -. "2 bags are wet" .-> G["Not in stock,<br/>no credit"]
  class A navy
  class B,C blue
  class D amber
  class E,F green
  class G red
  classDef navy fill:#1e3a5f,stroke:#0f2540,color:#ffffff
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
```

1. Check the material. Decide how much is still good.
2. Open **Returns**, press **New**, and enter the same contractor, tower and area as on the issue.
3. Enter **returned** and **accepted**. Accepted cannot be more than returned.
4. For a chargeable return use the rate of the issue, so that the credit fits the debit.
5. Press **Save return**.

**Good to know:** a return is not linked to one issue slip. What a contractor still has is shown in the contractor ledger.

## 4.9 Material out: material leaves the site

**Goal:** material goes away with papers and leaves the stock. **Who:** USER, ADMIN.

The **party** decides what kind of MON it is. The program takes this from the type of the supplier.

```mermaid
flowchart TB
  A["Material out, New<br/>choose the party"] --> B{"Type of<br/>the party"}
  B -- "SUPPLIER" --> C["RETURN<br/>back to the supplier"]
  B -- "SITE" --> D["TRANSFER<br/>to another site"]
  B -- "RENTAL" --> E["RENTAL"]
  C & D & E --> F["Save MON<br/>stock goes down"]
  F --> G["Print the gate pass"]
  G --> H{"Transfer?"}
  H -- yes --> I["The other site enters<br/>its own MRN when it arrives"]
  H -- no --> J["Done"]
  class A,C,D,E blue
  class B,H amber
  class F red
  class G,J green
  class I navy
  classDef navy fill:#1e3a5f,stroke:#0f2540,color:#ffffff
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
```

1. Open **Material out (MON)** and press **New**. Choose the party.
2. Enter challan, gate pass, vehicle, items, quantities and rates.
3. Press **Save MON** and **Print**. The driver takes the paper along.

**Mistakes to avoid**

- A transfer is **two** documents: MON here and MRN there. If the second is missing, the material is in nobody's stock.
- The same party with the same invoice and challan number is refused. There is no "save anyway" here.

## 4.10 Stock, with an example

**Stock is never typed in.** It is always calculated: receipts + accepted returns − issues − material out.

The life of an item called CEMENT:

| Day | Document | In | Out | Balance |
|---|---|--:|--:|--:|
| 10 April | MRN 1 | 100 | | **100** |
| 10 May | Issue 500 | | 40 | **60** |
| 11 May | Issue return 1: 6 back, 4 good | 4 | | **64** |
| 12 May | MON 1 to site B | | 14 | **50** |

```mermaid
xychart-beta
  title "Balance of CEMENT after each document"
  x-axis ["MRN +100", "Issue −40", "Return +4", "MON −14"]
  y-axis "Bags" 0 --> 120
  bar [100, 60, 64, 50]
```

| Question | Where to look |
|---|---|
| How much is there now? | **Stock report** |
| How much was there on 31 March? | **Stock report**, change the date |
| Why is it this figure? | **Item ledger**: shows every document |
| Do other sites have it? | **Item stock, all sites** (not for USER) |

> **Best practice:** if the count in the store differs from the program, do not look for a button to correct the figure. Open the item ledger, find the document that is wrong or missing, and correct that.

## 4.11 Rentals: hired material

**Goal:** it is known what is on hire and what rent is due. **Who:** USER, ADMIN. Hired material is not part of the stock.

1. When it arrives: **Rentals**, **New**, type **RECEIVED**; vendor, item, quantity and monthly rent per piece.
2. When it goes back: the same with type **RETURNED**. Spell vendor and item exactly as before; choose them from the suggestions.
3. For several items on one challan press **Save and add next item**. The header stays filled in.
4. At the end of the month open the reports **Partywise rent** and **Material on hire** and compare them with the vendor's bill.

The rent is monthly rent ÷ 30 for each piece and day. After every movement a new stretch begins:

```mermaid
flowchart LR
  A["1 April<br/>100 props arrive"] --> B["1 to 20 April<br/>20 days × 100 × ₹1<br/>= ₹2,000"]
  B --> C["21 April<br/>40 go back"]
  C --> D["21 to 30 April<br/>10 days × 60 × ₹1<br/>= ₹600"]
  D --> E["Rent for April<br/>₹2,600"]
  class A green
  class C red
  class B,D blue
  class E navy
  classDef navy fill:#1e3a5f,stroke:#0f2540,color:#ffffff
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
```

The monthly rent is ₹30 per prop, so ₹1 per day. The day of a movement counts with the new quantity.

**Mistakes to avoid:** a warning after a return says that more went back than ever came. Most often the vendor or item is spelled differently.

## 4.12 Correcting a document

**Goal:** mistakes are corrected openly, not hidden.

```mermaid
flowchart TB
  A["A saved document<br/>is wrong"] --> B{"Which field?"}
  B -- "remarks, vehicle,<br/>rate and similar" --> C["USER:<br/>open, change, Save changes"]
  B -- "date, supplier, item,<br/>quantity of an MRN or MON" --> D["Ask an ADMIN"]
  C & D --> E{"Saved by someone<br/>else meanwhile?"}
  E -- "yes" --> F["409: open again,<br/>repeat the change"] --> A
  E -- "no" --> G["Saved. The change log<br/>keeps before and after"]
  class A red
  class B,E amber
  class C,D blue
  class F red
  class G green
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
```

> **Why locked fields:** these are the fields that decide the stock and the money. Whoever counts the material should not be able to change the count quietly afterwards.

The admin sees every change under **Change log**: who, when, and the old and new value.

| Document | USER | ADMIN |
|---|---|---|
| MRN | everything except date, supplier, GSTIN, gate entry, PO number, challan, items and quantities | everything |
| Issue, issue return | everything except the slip number | the same |
| MON | everything except date, party, GSTIN, gate pass, challan, items and quantities | everything |
| Indent | while it is OPEN | the same |
| Purchase order | – (PURCHASER and ADMIN: as a new revision) | new revision |
| Rental | everything | also delete |

## 4.13 Scanned bills

**Goal:** the paper bill can be found next to its document. **Who:** USER and ADMIN; on orders PURCHASER and ADMIN.

```mermaid
flowchart TB
  A["Choose a file"] --> B{"At most<br/>10 MB?"}
  B -- yes --> C{"Really a PDF,<br/>JPG or PNG?"}
  C -- yes --> D["File into<br/>uploads folder"] --> E["Name into the<br/>database + change log"]
  B -- no --> X["Refused"]
  C -- no --> X
  class A blue
  class B,C amber
  class D,E green
  class X red
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
```

1. Save the document first. A file needs a document to belong to.
2. On the page of the document press **Attach a scan**. PDF, JPG or PNG, at most 10 MB.
3. **Show** opens it later. Only an ADMIN can remove it.

## 4.14 Reports and month end

**Goal:** the month is checked and the figures are handed on. **Who:** everybody can read; the store keeper prepares.

1. **Everything entered?** Compare the last RV, slip and MON numbers with the paper.
2. **Stock report:** look for negative balances. Each one is a missing receipt or a wrong issue.
3. **Monthly stock:** press **Excel** and enter the counted stock in the column "Physical stock". The file calculates shortage or surplus.
4. **Cumulative receipt:** compare with the bills in accounts.
5. **Contractor ledger:** debit minus credit is what each contractor owes.
6. **Diesel**, **Partywise rent** and **Material on hire**, if used.
7. Press **Excel** or **Print** and hand them on.

```mermaid
flowchart LR
  A["All documents<br/>entered"] --> B["No negative<br/>stock"] --> C["Counted against<br/>monthly stock"] --> D["Bills against<br/>cumulative receipt"] --> E["Contractors,<br/>diesel, rent"] --> F["Excel or<br/>print"]
  class A,B red
  class C,D,E blue
  class F green
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
```

> **Careful:** the counted stock lives only in the Excel file. The program does not save it. Also, a month is never locked: a document entered later with an old date changes the report. Keep the printed or Excel version as the final one.

| Question | Report |
|---|---|
| What is in stock, and what is it worth? | Monthly stock |
| How much did we buy? | Cumulative receipt |
| What did this supplier deliver? | Vendor ledger |
| What does this contractor owe? | Contractor ledger, Contractor detailed, Contractor month-wise |
| How much diesel did each vehicle use? | Diesel |
| What rent is due? What is on hire? | Partywise rent, Material on hire |
| What did we pay for this item before? | Item rate ledger (PURCHASER, ADMIN) |

## 4.15 Masters and users

**Who:** ADMIN; contractors, staff and vehicles also USER.

```mermaid
flowchart LR
  A["New item, supplier,<br/>contractor …"] --> B["Active<br/>can be chosen"]
  B -- "not used any more" --> C["Inactive<br/>hidden in forms,<br/>old documents stay"]
  C -- "needed again" --> B
  class A blue
  class B green
  class C grey
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef grey fill:#f1f5f9,stroke:#94a3b8,color:#0f172a
```

- **Search before you add.** The same supplier in two spellings gives two ledgers.
- **Never delete, make inactive.** Old documents need the name.
- **A person leaves:** deactivate the user. The very next click of that user is refused.
- **Password forgotten:** the admin sets a new one under **Users**; the person changes it in the user menu under **Change password**.
- **A changed supplier name** applies to new documents. Old documents keep the name that was on the paper.

## 4.16 Go-live and backup

**Who:** the person who runs the server. All commands are in [`deploy/DEPLOY.md`](../deploy/DEPLOY.md).

```mermaid
flowchart TB
  A["Install PostgreSQL and Node,<br/>fill in .env"] --> B["Build, create the tables,<br/>first data"]
  B --> C["Change the admin password"]
  C --> D["Set up automatic start,<br/>nightly backup and HTTPS"]
  D --> E["Import the Excel data,<br/>site by site"]
  E --> F{"Monthly stock equal<br/>in both programs?"}
  F -- "no" --> G["Find the difference"] --> E
  F -- "yes" --> H["Create users,<br/>short training"]
  H --> I["Excel becomes read-only.<br/>Work only here"]
  class A,B,D blue
  class C red
  class E,F amber
  class G red
  class H,I green
  classDef blue fill:#dbeafe,stroke:#3b82f6,color:#0f172a
  classDef amber fill:#fef3c7,stroke:#d97706,color:#0f172a
  classDef green fill:#dcfce7,stroke:#16a34a,color:#0f172a
  classDef red fill:#fee2e2,stroke:#dc2626,color:#0f172a
```

> **Careful:** from the day of the change there must be only one program. If some people continue in Excel, neither of the two is right.

**Backup**

- The nightly task saves the database **and** the `uploads` folder.
- Copy the backup to another computer. A backup on the same disk is lost together with the disk.
- Restore it once on a test database. A backup that was never tried is only a hope.

## 4.17 Messages and what to do

| Message | Why | What to do |
|---|---|---|
| Please log in again | Token expired, or the user was deactivated | Log in; otherwise ask the admin |
| Your role cannot perform this action | Not allowed for this role | Ask a person with the right role |
| You are not authorised for this site | A USER chose another site when logging in | Choose your own site |
| MRN … not found | Wrong number, or another site | Look at the site name at the top |
| Enter an invoice number or a challan number | Both are empty | Enter at least one |
| Duplicate MRN: this supplier invoice/challan is already entered | The bill is in the program | Open the existing MRN. "Save anyway" only if it is really a second one |
| Issue slip … already exists | The number is used | Check the paper, or leave the number empty |
| … was changed by someone else | Two people had it open | Reload the page, repeat the change |
| … issuing 5 but only 0 in stock | Stock too low; the slip **was saved** | Look for the missing receipt |
| Line …: accepted qty is more than invoice qty | Above the tolerance | Count again, or correct the tolerance |
| The same item is added twice … | Two lines with one item | Put them into one line |
| Unknown item code(s): … | Not in the item master | Ask the admin to add it |
| Only an admin can change this on a saved MRN: … | Locked field | Ask the admin |
| Cannot reach the server | Network, or the backend is not running | Check the network; test `/api/health` |

---

**Related documents:** [`BUSINESS_RULES.md`](BUSINESS_RULES.md) has every formula and the open questions, [`LEGACY_MAP.md`](LEGACY_MAP.md) shows where each Excel form went, and [`PROGRESS.md`](PROGRESS.md) lists what is finished.
