# Personal Expense Manager — Week 15 Endterm Stage II

Expense manager built with React, Express, PostgreSQL, JWT authentication, ExchangeRate-API and optional Ollama AI.

## Features
- Registration/login with bcryptjs password hashing.
- JWT token expires after one hour.
- PostgreSQL persists users and expenses.
- Users can only access their own expense records.
- Roles: `user` and `admin`; regular users are denied admin-only routes.
- Create, read, update and delete expenses.
- External USD/KZT exchange-rate API.
- Optional AI recommendations via Ollama Qwen 2.5 3B.

## API endpoints

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | JWT |
| GET | `/api/expenses` | JWT |
| POST | `/api/expenses` | JWT |
| PATCH | `/api/expenses/:id` | JWT |
| DELETE | `/api/expenses/:id` | JWT |
| GET | `/api/admin/users` | Admin JWT |
| GET | `/api/currency` | Public |
| POST | `/api/expenses/analyze` | JWT |
| GET | `/api/health` | Public |

For protected routes use `Authorization: Bearer YOUR_JWT_TOKEN`.

## Local setup

Requirements: Node.js 20+, PostgreSQL. Ollama is optional.

1. Install packages: `npm install`.
2. Create a PostgreSQL database, for example `expense_manager`.
3. Copy `.env.example` to `.env` and fill in your local database credentials and a long random JWT secret:

```env
PORT=5000
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/expense_manager
DATABASE_SSL=false
JWT_SECRET=use_a_long_random_secret_at_least_32_characters
CLIENT_URL=http://localhost:5173
VITE_API_URL=http://localhost:5000
OLLAMA_URL=http://localhost:11434/api/generate
OLLAMA_MODEL=qwen2.5:3b
```

4. Start backend: `npm run server`.
5. Start frontend in a second terminal: `npm run dev`.
6. Open the Vite URL printed in the terminal (usually http://localhost:5173).

The backend automatically creates the `users` and `expenses` tables. Never commit your real `.env` file. On Windows PowerShell, use `npm.cmd` if script execution policy blocks `npm`.

## Roles

New registrations always receive the `user` role. To promote a trusted account to admin for the course demonstration, run this SQL in your own database after registering:

```sql
UPDATE users SET role = 'admin' WHERE email = 'your-admin-email@example.com';
```

Log out and log in again to receive a JWT containing the updated role.

## API testing

Import `postman/Week15-API-Tests.postman_collection.json` into Postman. Set the collection variables if needed, start the backend, then run the requests in order. The collection checks registration, login, wrong password, missing/invalid tokens, expense CRUD, validation, admin permissions and currency API response.

The test table below is the required evidence record. **Actual results remain Pending** until you run the tests on your database and record the observed status/results; do not claim unexecuted tests passed.

| Test | Expected result | Actual result |
|---|---|---|
| Register valid account | 201, JWT returned, password hash stored in DB | Pending execution |
| Duplicate email | 409 | Pending execution |
| Invalid registration/password too short | 400 | Pending execution |
| Correct login | 200 and JWT | Pending execution |
| Wrong password | 401 | Pending execution |
| Missing or invalid token | 401 | Pending execution |
| Create/read/update/delete expense | 201/200; changes persist in PostgreSQL | Pending execution |
| Invalid expense amount | 400 | Pending execution |
| Regular user calls admin endpoint | 403 | Pending execution |
| Currency provider unavailable | 502 handled error | Pending execution |
| Ollama unavailable | 502 handled error | Pending execution |

## Deployment on Render

Create a Render PostgreSQL database, a backend Web Service and a frontend Static Site.

**Backend**
- Build command: `npm install`
- Start command: `npm run server`
- Environment: `DATABASE_URL` (Render internal DB URL), `DATABASE_SSL=true` if required by provider, `JWT_SECRET` (long random value), `CLIENT_URL` (deployed frontend URL), and optionally `OLLAMA_URL` / `OLLAMA_MODEL`.

**Frontend**
- Build command: `npm install && npm run build`
- Publish directory: `dist`
- Environment variable: `VITE_API_URL` = deployed backend URL.

Check `https://YOUR-BACKEND.onrender.com/api/health`; it should report `status: ok` and `database: connected`. Then register and test CRUD in the deployed frontend.

**AI deployment note:** Ollama defaults to localhost. A deployed server cannot reach Ollama on your personal computer. AI works in production only with a reachable hosted Ollama endpoint; otherwise the endpoint returns a handled 502. Currency API remains independent.

## Demo checklist
1. Register and log in.
2. Create an expense and refresh to show PostgreSQL persistence.
3. Demonstrate protected endpoints and missing-token rejection.
4. Show a regular user's 403 response on the admin route.
5. Show live USD/KZT exchange rate.
6. Show AI output when Ollama is available or the handled failure.
7. Show validation errors and completed Postman test results.

