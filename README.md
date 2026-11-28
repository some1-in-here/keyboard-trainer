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
npm install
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
GRANT ALL PRIVILEGES ON keyboard_trainer.* TO 'keyboard_trainer'@'localhost';
EXIT;
```

Load the schema from the repository root:

```bash
mysql -u keyboard_trainer -p keyboard_trainer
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

Optional: configure `EMAIL_ADDRESS` and `EMAIL_PASSWORD` for password recovery. Practice
texts are generated locally using `lorem-ipsum`; no external API or API key is required.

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
