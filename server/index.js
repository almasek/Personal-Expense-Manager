
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pg from "pg";

dotenv.config();

const { Pool } = pg;
const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is required in environment variables");
}

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required in environment variables");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true"
    ? { rejectUnauthorized: false }
    : undefined
});

app.use(cors({
  origin: process.env.CLIENT_URL
    ? process.env.CLIENT_URL.split(",")
    : true
}));

app.use(express.json({ limit: "20kb" }));

// DATABASE INITIALIZATION
async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(80) NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'user'
        CHECK (role IN ('user', 'admin')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name VARCHAR(120) NOT NULL,
      amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
      category VARCHAR(60) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS expenses_user_id_idx
    ON expenses(user_id);
  `);

  console.log("PostgreSQL tables are ready");
}

// AUTHENTICATION
function createToken(user) {
  return jwt.sign(
    { userId: user.id, role: user.role },
    JWT_SECRET,
    { expiresIn: "1h" }
  );
}

function authenticateToken(req, res, next) {
  const header = req.headers.authorization || "";

  if (!header.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Authorization token is required"
    });
  }

  try {
    req.user = jwt.verify(header.slice(7), JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({
      message: "Invalid or expired token"
    });
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== "admin") {
    return res.status(403).json({
      message: "Admin permission required"
    });
  }

  next();
}

// GENERAL ROUTES
app.get("/", (_req, res) => {
  res.json({
    message: "Personal Expense Manager API is running"
  });
});

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");

    res.json({
      status: "ok",
      database: "connected"
    });
  } catch {
    res.status(503).json({
      status: "error",
      database: "unavailable"
    });
  }
});

// REGISTRATION
app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body || {};

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 80 ||
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 72
    ) {
      return res.status(400).json({
        message: "Enter a valid name, email and password (8-72 characters)"
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, role`,
      [name.trim(), email.trim().toLowerCase(), passwordHash]
    );

    const user = result.rows[0];

    return res.status(201).json({
      message: "Registration successful",
      user,
      token: createToken(user)
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        message: "Email is already registered"
      });
    }

    console.error("Registration error:", error.message);

    return res.status(500).json({
      message: "Could not register user"
    });
  }
});

// LOGIN
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required"
      });
    }

    const result = await pool.query(
      `SELECT id, name, email, role, password_hash
       FROM users WHERE email = $1`,
      [email.trim().toLowerCase()]
    );

    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({
        message: "Incorrect email or password"
      });
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    };

    return res.json({
      message: "Login successful",
      user: safeUser,
      token: createToken(safeUser)
    });
  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      message: "Could not log in"
    });
  }
});

// CURRENT USER
app.get("/api/auth/me", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, name, email, role FROM users WHERE id = $1",
      [req.user.userId]
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    res.json({ user: result.rows[0] });
  } catch {
    res.status(500).json({
      message: "Could not load user"
    });
  }
});

// GET EXPENSES
app.get("/api/expenses", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, amount::float AS amount,
       category, created_at
       FROM expenses
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user.userId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not load expenses"
    });
  }
});

// CREATE EXPENSE
app.post("/api/expenses", authenticateToken, async (req, res) => {
  const { name, amount, category } = req.body || {};

  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 120 ||
    typeof amount !== "number" ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    typeof category !== "string" ||
    !category.trim() ||
    category.trim().length > 60
  ) {
    return res.status(400).json({
      message: "Invalid expense data"
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO expenses (user_id, name, amount, category)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, amount::float AS amount,
       category, created_at`,
      [req.user.userId, name.trim(), amount, category.trim()]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not add expense"
    });
  }
});

// UPDATE EXPENSE
app.patch("/api/expenses/:id", authenticateToken, async (req, res) => {
  const id = Number(req.params.id);
  const { name, amount, category } = req.body || {};

  if (
    !Number.isInteger(id) ||
    id <= 0 ||
    (name !== undefined &&
      (typeof name !== "string" || !name.trim() || name.trim().length > 120)) ||
    (amount !== undefined &&
      (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0)) ||
    (category !== undefined &&
      (typeof category !== "string" || !category.trim() || category.trim().length > 60)) ||
    (name === undefined && amount === undefined && category === undefined)
  ) {
    return res.status(400).json({
      message: "Invalid expense update"
    });
  }

  try {
    const current = await pool.query(
      `SELECT id, name, amount, category
       FROM expenses
       WHERE id = $1 AND user_id = $2`,
      [id, req.user.userId]
    );

    if (!current.rows[0]) {
      return res.status(404).json({
        message: "Expense not found"
      });
    }

    const old = current.rows[0];

    const result = await pool.query(
      `UPDATE expenses
       SET name=$1, amount=$2, category=$3
       WHERE id=$4 AND user_id=$5
       RETURNING id, name, amount::float AS amount,
       category, created_at`,
      [
        name === undefined ? old.name : name.trim(),
        amount === undefined ? old.amount : amount,
        category === undefined ? old.category : category.trim(),
        id,
        req.user.userId
      ]
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not update expense"
    });
  }
});

// DELETE EXPENSE
app.delete("/api/expenses/:id", authenticateToken, async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      message: "Invalid expense id"
    });
  }

  try {
    const result = await pool.query(
      `DELETE FROM expenses
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [id, req.user.userId]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        message: "Expense not found"
      });
    }

    res.json({
      message: "Expense deleted successfully"
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not delete expense"
    });
  }
});

// ADMIN ROUTE
app.get(
  "/api/admin/users",
  authenticateToken,
  requireAdmin,
  async (_req, res) => {
    try {
      const result = await pool.query(
        `SELECT id, name, email, role, created_at
         FROM users ORDER BY id`
      );

      res.json(result.rows);
    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: "Could not load users"
      });
    }
  }
);

// CURRENCY API
let currencyCache = null;

app.get("/api/currency", async (_req, res) => {
  try {
    if (currencyCache && Date.now() < currencyCache.expiresAt) {
      return res.json(currencyCache.data);
    }

    const currencyApiUrl =
      process.env.CURRENCY_API_URL ||
      "https://open.er-api.com/v6/latest/USD";

    const response = await fetch(currencyApiUrl, {
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) {
      throw new Error("Currency provider returned an error");
    }

    const result = await response.json();

    if (
      result.result !== "success" ||
      typeof result.rates?.KZT !== "number"
    ) {
      throw new Error("Invalid currency response");
    }

    const data = {
      base: "USD",
      target: "KZT",
      rate: result.rates.KZT,
      lastUpdated: result.time_last_update_utc,
      source: "ExchangeRate-API"
    };

    currencyCache = {
      data,
      expiresAt:
        (result.time_next_update_unix ||
          Math.floor(Date.now() / 1000) + 3600) * 1000
    };

    res.json(data);
  } catch (error) {
    console.error("Currency API error:", error.message);

    res.status(502).json({
      message: "Could not get currency exchange rate"
    });
  }
});

// AI EXPENSE ANALYSIS
app.post(
  "/api/expenses/analyze",
  authenticateToken,
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT name, category, amount::float AS amount
         FROM expenses
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [req.user.userId]
      );

      if (!result.rows.length) {
        return res.status(400).json({
          message: "There are no expenses to analyze"
        });
      }

      const expenseList = result.rows
        .map(item => `Name: ${item.name}, category: ${item.category}`)
        .join("\n");

      const prompt = `You are a personal finance assistant. Analyze these expense categories:
${expenseList}
Give exactly 3 short practical money-saving recommendations in simple Russian. Do not invent information.`;

      const ollamaUrl =
        process.env.OLLAMA_URL ||
        "http://localhost:11434/api/generate";

      const response = await fetch(ollamaUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: process.env.OLLAMA_MODEL || "qwen2.5:3b",
          prompt,
          stream: false
        }),
        signal: AbortSignal.timeout(30000)
      });

      if (!response.ok) {
        throw new Error("AI provider returned an error");
      }

      const ai = await response.json();

      res.json({
        totalExpenses: result.rows.reduce(
          (sum, item) => sum + item.amount,
          0
        ),
        analysis: ai.response
      });
    } catch (error) {
      console.error("AI analysis error:", error.message);

      res.status(502).json({
        message: "AI service is unavailable. Check OLLAMA_URL and the model."
      });
    }
  }
);

// GLOBAL ERROR HANDLER
app.use((error, _req, res, _next) => {
  console.error(error);

  res.status(500).json({
    message: "Internal server error"
  });
});

// START SERVER
const server = app.listen(PORT, async () => {
  try {
    await initializeDatabase();

    console.log(`Server listening on port ${PORT}`);
  } catch (error) {
    console.error(
      "Database initialization failed:",
      error.message
    );

    process.exit(1);
  }
});

// SHUTDOWN
async function shutdown() {
  server.close();
  await pool.end();
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
