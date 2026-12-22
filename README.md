# Site Inventory – API

Backend of the site store program: receipts (MRN), issues, returns, material out, rentals, indents, purchase orders,
stock, ledgers and reports. It replaces the Excel/VBA **InventoryProgram**. NestJS + TypeORM + PostgreSQL.

The web app is in the separate `frontend` repo.

## Requirements
Node.js 20+ (22 recommended) and PostgreSQL 16 or 17 installed as a normal service.

## First run
In `psql` as `postgres`:
```sql
CREATE USER inventory WITH PASSWORD 'inventory';
CREATE DATABASE inventory OWNER inventory;
```
Then:
```bash
cp .env.example .env        # Windows: copy .env.example .env   – then set JWT_SECRET
npm install
npm run migration:run
npm run seed                # sites, drop-down values and the login admin / admin123
npm run start:dev           # check: http://localhost:4000/api/health
```
Change the admin password after the first login.

## Settings (`.env`)
| Name | Meaning |
|---|---|
| `DATABASE_URL` | PostgreSQL connection |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | login token: a long random text, and how long a login lasts |
| `PORT`, `HOST` | address the API listens on (port 4000) |
| `CORS_ORIGIN` | address of the web app |
| `LEGACY_DATA_DIR` | folder with the old Excel files, for the import |
| `UPLOAD_DIR` | scanned bills (default `uploads/`) |

## Import the old Excel data
One site at a time. Documents that are already imported are skipped.
```bash
npm run import:excel -- --site "TREVOC GURUGRAM" --file-suffix "INVENTORY PROGRAM"
#   with the item master (recommended): add  --itemmaster ../legacy/data/itemmaster.xlsx
```

## Commands
| Command | Does |
|---|---|
| `npm run start:dev` | API with automatic restart |
| `npm run build`, `npm run start:prod` | build and run for production |
| `npm run lint` | type check |
| `npm test` | unit tests |
| `npm run test:e2e` | API tests; they use their own schema in the `.env` database and remove it again |
| `npm run migration:generate` / `migration:run` / `migration:revert` | database changes |

Server setup, HTTPS and backup: `deploy/DEPLOY.md` in the parent folder. Rules for changing the code: `CLAUDE.md`.
Design, APIs and SQL explained: `docs/ARCHITECTURE.md` in the parent folder.
