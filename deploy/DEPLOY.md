# Running the program on a Windows server (no Docker)

One Windows PC or server runs everything: PostgreSQL (Windows service), the API (port 4000), the web app (port 3000)
and Caddy, which gives the users one HTTPS address.

## 1. Install
1. Node.js 22 LTS **for all users**, PostgreSQL 16 or 17, and [Caddy](https://caddyserver.com/download) (one `caddy.exe`).
2. In `psql` as `postgres` (choose your own password):
   ```sql
   CREATE USER inventory WITH PASSWORD 'a-long-password';
   CREATE DATABASE inventory OWNER inventory;
   ```
3. Copy (or `git clone`) `backend` and `frontend` side by side into one folder, e.g. `C:\SiteInventory`. The folder names must stay `backend` and `frontend`.
   All commands below start in that folder.
4. `backend\.env` from `.env.example`: set `DATABASE_URL` with that password and `JWT_SECRET` to a long random text:
   `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

## 2. Build
```powershell
cd backend;  npm ci; npm run build; npm run migration:run; npm run seed
cd ..\frontend; npm ci; npm run build      # the API address (API_URL, default http://localhost:4000) is fixed at this moment
```
`npm run seed` creates `admin` / `admin123`. **Log in and change this password first** (account menu at the top right > Change password).

## 3. Start with Windows, back up every night
In PowerShell **as administrator**, with the backup folder on another disk:
```powershell
powershell -ExecutionPolicy Bypass -File backend\deploy\install-tasks.ps1 -BackupTarget E:\inventory-backup
```
Logs: `backend\deploy\logs\api.log` and `web.log`.

## 4. HTTPS
Change the name in `backend\deploy\Caddyfile`, try it with `caddy run --config backend\deploy\Caddyfile`, then set it up as a service
([instructions](https://caddyserver.com/docs/running#windows-service)). Open only port 443 in the Windows firewall; 3000, 4000 and 5432 stay closed.

## 5. Update to a new version
```powershell
Stop-ScheduledTask -TaskPath '\SiteInventory\' -TaskName api; Stop-ScheduledTask -TaskPath '\SiteInventory\' -TaskName web
powershell -ExecutionPolicy Bypass -File backend\deploy\backup.ps1 -Target E:\inventory-backup
# copy the new files, then repeat step 2 without the seed
Start-ScheduledTask -TaskPath '\SiteInventory\' -TaskName api; Start-ScheduledTask -TaskPath '\SiteInventory\' -TaskName web
```

## 6. Restore
Try this once before go-live, into an empty database (`CREATE DATABASE inventory_restore OWNER inventory;` as `postgres`), so you know
the backups work. The message that schema "public" already exists is normal.
```powershell
& 'C:\Program Files\PostgreSQL\17\bin\pg_restore.exe' -h localhost -U inventory -d inventory_restore --no-owner E:\inventory-backup\inventory-YYYYMMDD-HHMM.dump
```
Copy the `uploads` folder of the backup to `backend\uploads`.

## 7. Go-live per site
1. Get `itemmaster.xlsx` and answer the open questions in [PROGRESS.md](../docs/PROGRESS.md).
2. Check state code, GSTIN and addresses under Admin > Sites.
3. Import: `npm run import:excel -- --site "<SITE>" --file-suffix "<SUFFIX>" --itemmaster <path>\itemmaster.xlsx`
4. Compare Reports > Monthly stock with the Excel statement of the same month.
5. Create the users, show them the program, and make the Excel files read-only on the same day.
