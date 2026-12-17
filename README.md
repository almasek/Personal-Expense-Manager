# Personal Expense Manager — Week 15 Endterm Stage II

A full-stack expense manager with PostgreSQL persistence, JWT authentication, role-based access, currency exchange data, and an optional Ollama AI assistant.

## Features

- Register and log in with email and password.
- Passwords are hashed with bcryptjs (never stored as plain text).
- JWT access token expires after 1 hour.
- Every expense belongs to its owner. Users cannot read, edit, or delete another user's expenses.
- Roles: `user` and `admin`. Registration always creates a normal user; only an administrator can access the admin users endpoint.
- PostgreSQL stores accounts and expenses.
- USD/KZT exchange rate is retrieved from ExchangeRate-API.
- Optional AI analysis uses Ollama (Qwen 2.5 3B).

## Technology

React + Vite, Node.js + Express, PostgreSQL + pg, bcryptjs, jsonwebtoken, ExchangeRate-API, Ollama.

## API

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create account |
| POST | `/api/auth/login` | Public | Login and receive JWT |
| GET | `/api/auth/me` | JWT | Current account |
| GET | `/api/expenses` | JWT | List own expenses |
| POST | `/api/expenses` | JWT | Create expense |
| PATCH | `/api/expenses/:id` | JWT | Update own expense |
| DELETE | `/api/expenses/:id` | JWT | Delete own expense |
| GET | `/api/admin/users` | Admin JWT | List registered users |
| GET | `/api/currency` | Public | Current USD/KZT rate |
| POST | `/api/expenses/analyze` | JWT | AI recommendations |
| GET | `/api/health` | Public | API and database health |

Send protected requests with this header:

```
Authorization: Bearer YOUR_JWT_TOKEN
```

## Local setup

Requirements: Node.js 20+, PostgreSQL, and (optional for AI) Ollama.

1. Clone the repository and install dependencies:

```bash
npm install
```

2. Create a PostgreSQL database named `expense_manager`.

3. Copy `.env.example` to `.env` and set your own database connection and JWT secret. Example:

```env
PORT=5000
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/expense_manager
DATABASE_SSL=false
JWT_SECRET=use_a_long_random_secret_here_at_least_32_chars
CLIENT_URL=http://localhost:5173
VITE_API_URL=http://localhost:5000
OLLAMA_URL=http://localhost:11434/api/generate
OLLAMA_MODEL=qwen2.5:3b
```

Do not upload `.env` to GitHub. The backend creates the required database tables on startup.

4. Start backend in terminal 1:

```bash
npm run server
```

5. Start frontend in terminal 2:

```bash
npm run dev
```

Open the Vite URL shown in the terminal (normally http://localhost:5173). On Windows PowerShell, use `npm.cmd` if script execution policy blocks `npm`.

## Manual test plan and evidence

Run these checks against a fresh local database or the deployed API. Record the real response/status and screenshot for the endterm demonstration; do not mark a test as passed until it has actually been run.

| Test | Request / action | Expected result | Actual result |
|---|---|---|---|
| Registration | POST /api/auth/register with valid name, email, password | 201, user and JWT; DB stores password hash | Pending execution |
| Duplicate email | Register same email again | 409 conflict | Pending execution |
| Invalid registration | Password shorter than 8 characters | 400 validation error | Pending execution |
| Login | POST /api/auth/login with correct credentials | 200 and JWT | Pending execution |
| Wrong password | Login with incorrect password | 401 | Pending execution |
| Missing token | GET /api/expenses without Authorization | 401 | Pending execution |
| Invalid token | GET /api/expenses with invalid JWT | 401 | Pending execution |
| Create expense | POST /api/expenses with valid JWT and valid data | 201; row saved in PostgreSQL | Pending execution |
| Invalid expense | POST /api/expenses with amount <= 0 | 400 | Pending execution |
| Read own data | GET /api/expenses with JWT | 200; only current user's rows | Pending execution |
| Delete expense | DELETE /api/expenses/:id with owner JWT | 200; row removed from DB | Pending execution |
| Role permissions | GET /api/admin/users as normal user | 403 | Pending execution |
| Currency provider failure | Stop network/provider access and call GET /api/currency | 502 with clear error | Pending execution |
| AI provider failure | Stop Ollama and POST /api/expenses/analyze | 502 with clear error | Pending execution |

Database CRUD is covered by expense create/read/update/delete routes. SQL queries use parameters to avoid SQL injection.

## Deployment (Render)

Create three Render resources: a PostgreSQL database, a Node Web Service for the backend, and a Static Site for the Vite frontend.

**Backend Web Service**
- Build command: `npm install`
- Start command: `npm run server`
- Add environment variables: `DATABASE_URL` (Render internal database URL), `DATABASE_SSL=true` if required by your DB provider, `JWT_SECRET` (generate a long random secret), `CLIENT_URL` (your deployed frontend URL), `OLLAMA_URL` only if you have a reachable hosted Ollama endpoint, and `OLLAMA_MODEL`.

**Frontend Static Site**
- Build command: `npm install && npm run build`
- Publish directory: `dist`
- Environment variable: `VITE_API_URL` set to the backend service URL, e.g. `https://YOUR-BACKEND.onrender.com`.

After deployment, open `https://YOUR-BACKEND.onrender.com/api/health`. It should return a healthy database status. Then register a new account in the frontend and test expense CRUD.

**Important AI note:** the current Ollama URL defaults to localhost. A deployed server cannot access Ollama running on your personal computer. AI will work in production only if you configure a publicly reachable, secured Ollama endpoint; otherwise the API returns a clear 502 error. Currency exchange is a separate external API integration.

## Demo checklist

1. Register and log in.
2. Show JWT-protected expense list and add a new expense.
3. Refresh the page and show that data persists in PostgreSQL.
4. Show that a regular user receives 403 from the admin-only route.
5. Show USD/KZT data from the external provider.
6. Demonstrate an AI response when Ollama is running, or its handled failure when unavailable.
7. Show at least one validation/error response and the test table above.
