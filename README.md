# MailDesk

MailDesk is a React/Vite email-client interface backed by an Express REST API and MySQL. The approved Phase 1 interface is retained; this milestone replaces demo authentication and runtime mock data with authenticated database access.

## Requirements

- Node.js 20.19+ (required by the current Vite toolchain)
- npm
- Access to a MySQL-compatible database (the configured environment uses Aiven MySQL 8.4)
- The provider CA certificate when verified TLS is enabled

The backend has no in-memory fallback. It requires explicit DB connection settings and `JWT_SECRET`. With `DB_SSL=true`, it also requires a readable, valid CA certificate and verifies the certificate chain and hostname.

## Aiven MySQL configuration

The application is configured through environment variables and does not depend on a local MySQL service. Copy the example once and fill in the values locally:

```powershell
Copy-Item .\server\.env.example .\server\.env
notepad .\server\.env
```

Set these values in `server/.env`:

```dotenv
PORT=5000
JWT_SECRET=<private random value, at least 32 characters>
DB_HOST=mysql-1a2fbe4e-student-13c.k.aivencloud.com
DB_PORT=26143
DB_USER=avnadmin
DB_PASSWORD=<private Aiven password>
DB_NAME=maildesk
DB_SSL=true
DB_SSL_CA=<absolute path to downloaded Aiven CA certificate>
CLIENT_ORIGIN=http://localhost:5173
```

Download the CA certificate for the Aiven service from the Aiven console and set `DB_SSL_CA` to its local path. Quote the value if the Windows path contains spaces. The backend loads that CA, requires certificate-chain validation, and enables hostname verification. Missing, unreadable, or invalid TLS configuration fails startup; it never retries without TLS. For a different MySQL provider, change only the DB environment values and provide its trusted CA. `DB_SSL=false` must be explicit for a trusted non-TLS development database; it is not appropriate for Aiven.

Generate a JWT secret locally and place it only in the ignored `.env` file:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Never put passwords, JWT secrets, or private certificate contents in source control or chat. `server/.env` is ignored by Git.

## Database schema and safe initialization

The schema targets the `maildesk` database and creates `schema_migrations`, `users`, `auth_sessions`, `messages`, and `attachments` if they are absent. It does not drop, truncate, or reset tables. It defines unique user emails, ownership foreign keys, folder constraints, and indexes. The fresh-schema script does not record migration `001`: that version is recorded by the migration only after its existing-database changes have run.

Before applying SQL to an existing Aiven database, connect with MySQL Workbench using the Aiven host/port, TLS, and downloaded CA. Confirm the selected database and inspect its schema and migration state:

```sql
SELECT DATABASE();
SHOW TABLES FROM maildesk;
SELECT version, name, applied_at FROM maildesk.schema_migrations ORDER BY version;
SELECT table_name, column_name, column_type, is_nullable
  FROM information_schema.columns
  WHERE table_schema = 'maildesk'
  ORDER BY table_name, ordinal_position;
SELECT table_name, index_name, column_name
  FROM information_schema.statistics
  WHERE table_schema = 'maildesk'
  ORDER BY table_name, index_name, seq_in_index;
SELECT DISTINCT folder FROM maildesk.messages;
SELECT DISTINCT previous_folder FROM maildesk.messages WHERE previous_folder IS NOT NULL;
```

If a table does not yet exist, run only the applicable inspection queries. Do not run a migration if inspection reveals an unknown schema state or values that the migration could coerce. The current migration modifies message column definitions and fills null bodies from previews; take a provider backup and inspect those rows and column widths first. Apply only reviewed, necessary changes. Migration `001` records its version in `schema_migrations` after its changes; its table and index additions are repeatable. This project has not automatically applied schema changes to a remote database.

For a confirmed fresh `maildesk` database, review `server/database/schema.sql` and execute it in a Workbench SQL tab connected to Aiven. The script starts with `CREATE DATABASE IF NOT EXISTS maildesk` and `USE maildesk`; do not run it if the database's contents or schema are unknown. For an existing installation, compare the inspection results to the schema and migration before changing anything.

The schema has one recipient field because that matches the current compose interface. A separate TO/CC/BCC table is deferred until the UI supports those fields.

## Install and run

Install dependencies:

```bash
npm install
npm --prefix server install
```

Start the backend and frontend in separate terminals from the project root:

```bash
npm run dev:server
npm run dev
```

The Vite development server proxies `/api/*` to `http://localhost:5000`. The API can also be started in production with `npm run start:server`.

## Authentication and API

The API provides:

- `POST /api/auth/register` — create a MySQL account and issue a signed token.
- `POST /api/auth/login` — verify a password against the stored bcrypt hash and issue a token.
- `POST /api/auth/logout` — revoke the current token's database session.
- `GET /api/auth/me` — validate the current session and return safe user fields.
- Protected `GET/POST/PATCH/DELETE /api/messages` operations for listing, sending, drafts, flags, read state, and folder changes.

The frontend provides `/login` and `/register` forms with email/password validation, password confirmation, loading and error feedback, and navigation between the forms. Successful registration or login opens the protected mailbox. Protected routes validate a saved token with `GET /api/auth/me` before rendering and redirect unauthenticated users to sign in. The header sign-out action revokes the active server session.

Tokens expire after 12 hours and are checked against `auth_sessions` on protected requests. Logout revokes the token's session in MySQL. Passwords and database credentials are never included in API responses or application logs.

The browser currently keeps the bearer token in `localStorage`, which is vulnerable to token theft if a cross-site scripting flaw is introduced. Use HTTPS in deployment, keep dependencies updated, and do not deploy this bearer-token storage approach as a high-security environment without first moving tokens into secure HttpOnly cookies and adding CSRF protections.

## Health and database status

`GET /api/health` reports the HTTP API process and database state separately:

- HTTP `200`, `{"status":"ok","database":"connected","service":"maildesk-api"}` when MySQL responds.
- HTTP `503`, `{"status":"degraded","database":"unavailable","service":"maildesk-api"}` when MySQL cannot be reached.

The process may be running while the database is unavailable; in that state database-backed API operations return `503` and no in-memory fallback is used.

## Validation and tests

```bash
npm run lint
npm run build
npm --prefix server test
```

On Windows, use the same commands from PowerShell. The ordinary backend test command runs only database-independent unit tests and does not load `.env` or connect to MySQL.

Write-capable database integration tests are separate and require a dedicated MySQL database whose name ends in `_test`. Never designate the normal `maildesk` database for testing. Create and initialize the isolated test database yourself, then configure `server/.env` with its distinct name in `MAILDESK_TEST_DATABASE`; keep `DB_NAME` set to the normal application database. The test database must use the same verified TLS settings and credentials as the configured provider, with privileges limited to the isolated test database where possible.

Only after confirming the isolated database and its schema, opt in explicitly in `server/.env`:

```dotenv
MAILDESK_RUN_DB_INTEGRATION_TESTS=true
MAILDESK_TEST_DATABASE=maildesk_integration_test
```

Run the integration suite explicitly:

```bash
npm --prefix server run test:db-integration
```

The runner rejects missing or invalid opt-in, a test database equal to `DB_NAME`, the normal `maildesk` database, and database names that do not end in `_test`. Before its first write and before cleanup it verifies the server-selected database with `SELECT DATABASE()`. Cleanup is limited to user IDs and emails returned by registration during that run. Without the explicit opt-in and separate database designation, the integration suite is not run; a skipped suite is not a successful MySQL verification.

## Known limitations

- No SMTP/IMAP integration; creating a sent message currently stores it in the user's Sent folder and does not deliver external email.
- Attachments are represented in the schema only; no upload or download endpoint is available.
- The compose UI supports one recipient; TO/CC/BCC is deferred.
