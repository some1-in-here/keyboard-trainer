# Keyboard Trainer

A web application for practicing touch typing, testing typing speed and accuracy, and
tracking personal results. Supports custom practice texts and an on-screen keyboard.

**Stack:** Astro, TypeScript, SCSS, Node.js, Express, MySQL.

## Getting started

### 1. Prerequisites

- Node.js 24 LTS (with npm)
- MySQL 8+

### 2. Install dependencies

```bash
git clone -b actualization https://github.com/some1-in-here/keyboard-trainer.git
cd keyboard-trainer
npm ci
```

### 3. Set up the database

Connect to MySQL as an administrator:

```bash
mysql -u root -p
```

Create a database and an application user. Choose your own password:

```sql
CREATE DATABASE keyboard_trainer CHARACTER SET utf8mb4;
CREATE USER 'keyboard_trainer'@'localhost' IDENTIFIED BY 'your_password';
GRANT SELECT, INSERT, UPDATE, DELETE ON keyboard_trainer.* TO 'keyboard_trainer'@'localhost';
EXIT;
```

Load the schema from the repository root:

```bash
mysql -u root -p keyboard_trainer
```

```sql
SOURCE backend/database/schema.sql;
EXIT;
```

### 4. Configure the environment

Create `backend/.env` from `backend/.env.example`.

On Linux/macOS:

```bash
cp backend/.env.example backend/.env
```

On Windows (PowerShell):

```powershell
Copy-Item backend/.env.example backend/.env
```

Set your database credentials in `backend/.env`:

```dotenv
DB_HOST=localhost
DB_PORT=3306
DB_DATABASE=keyboard_trainer
DB_USER=keyboard_trainer
DB_PASSWORD=your_password
```

Configure `EMAIL_ADDRESS`, `EMAIL_PASSWORD`, `SMTP_HOST`, and `SMTP_PORT` to enable registration, email verification and password recovery. These flows require SMTP; without it, existing accounts can still sign in but new registration and recovery are unavailable. Practice texts are generated locally using `lorem-ipsum`.

New passwords must be 15–128 characters. Registration starts with an emailed link; the recipient chooses their name and password on the verification page. Changing email requires the current password and confirmation from the new mailbox. Existing accounts created before this change can sign in with their existing password, but must verify their email in profile settings before using password recovery.

For an existing database, stop the application, back up the database, and apply the following migrations **once**, in order, as a migration/admin user (not as the runtime user):

```bash
mysql -u root -p keyboard_trainer < backend/database/migrations/001-email-verification.sql
mysql -u root -p keyboard_trainer < backend/database/migrations/002-recovery-requests.sql
```

For a new database, only load the current schema; do not run the migrations on top of it. Production session and recovery cookies have new names; users must sign in again.

## Development

From the repository root:

```bash
npm run dev
```

Open [http://localhost:4321](http://localhost:4321). The API runs on port 5000.

## Build and run

```bash
npm run build
npm start
```

Open [http://localhost:5000](http://localhost:5000). Express serves both the built
frontend and the API.

## Testing

Run the test suite:

```bash
npm test
```

Run type checks and linting:

```bash
npm run typecheck
npm run lint
```

Run the tests in watch mode:

```bash
npx vitest
```

## Production security

Use `NODE_ENV=production`, `APP_ORIGIN=https://trainer.example.com` (exact origin, without a trailing slash), `HOST=127.0.0.1`, `TRUST_PROXY=loopback`, a unique database password and HTTPS. The default listener is loopback-only. Do not expose Express or MySQL directly to the Internet.

Example Nginx upstream configuration (inside an existing TLS server block):

```nginx
location / {
    proxy_pass http://127.0.0.1:5000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $remote_addr;
    client_max_body_size 256k;
    proxy_connect_timeout 5s;
    proxy_read_timeout 30s;
}
```

If Nginx is in a separate container, set HOST to 0.0.0.0 inside the application container, set TRUST_PROXY to the actual trusted proxy IP/subnet, and keep the application port on a private network. Do not trust arbitrary forwarded headers. Restrict ingress at the proxy and firewall; configure connection/request limits there too.

Keep the application and database under separate unprivileged users/containers, with explicit CPU, memory, process and disk/volume limits and backups. These controls are essential on a shared VPS. Use a single application process with the current in-memory rate limit stores; a multi-instance deployment requires shared stores and shared mail limits. Mail delivery is best effort with bounded concurrency/queue and timeouts. Avoid storing secrets in images or logs.

Statistics retain the newest 200 tests per account (older tests are removed on the next write). History is paginated in batches of 10, with a server maximum of 20. Statistics are personal, client-reported data, not authoritative competitive scores. Keep the database volume bounded and monitor usage; per-account quotas do not provide a global disk quota.

Before deployment, run:

```bash
npm ci
npm audit
npm audit --omit=dev
npm run typecheck
npm run lint
npm test
npm run build
```

Do not blindly apply forced dependency upgrades. Run the application with only the required runtime dependencies and built static assets.
