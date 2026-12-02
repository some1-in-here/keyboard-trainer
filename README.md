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

Set the database and SMTP credentials in `backend/.env`:

```dotenv
DB_HOST=localhost
DB_PORT=3306
DB_DATABASE=keyboard_trainer
DB_USER=keyboard_trainer
DB_PASSWORD=your_password

EMAIL_ADDRESS=your_email
EMAIL_PASSWORD=your_email_password
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
```

SMTP is required for registration, email verification and password recovery.

<details>
<summary>Migrating an existing database</summary>

Stop the application, back up the database, and apply these migrations once as an administrator:

```bash
mysql -u root -p keyboard_trainer < backend/database/migrations/001-email-verification.sql
mysql -u root -p keyboard_trainer < backend/database/migrations/002-recovery-requests.sql
```

Skip this step for new databases. Existing users must sign in again and verify their email before using password recovery.

</details>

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

<details>
<summary>Production security</summary>

- Set `NODE_ENV=production`, `APP_ORIGIN` to the exact HTTPS origin (without a trailing slash), and use a strong database password.
- Keep Express and MySQL private. Set `TRUST_PROXY` to the trusted reverse proxy address or subnet; use `loopback` for a local Nginx instance.
- Use unprivileged services, resource limits, backups and proxy-level rate limits. Use shared rate-limit stores for multiple application instances.
- Run `npm ci`, `npm audit`, tests and the build before deployment.

Example Nginx configuration (inside a TLS server block):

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

For Docker, bind the application to `0.0.0.0` inside the container and keep its port on a private network.

</details>
