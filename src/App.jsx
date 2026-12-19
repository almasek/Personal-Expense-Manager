
import { useEffect, useState, useCallback } from "react";
import "./App.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function App() {
  const [token, setToken] = useState(
    () => localStorage.getItem("pem_token") || ""
  );

  const [user, setUser] = useState(null);
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [expenses, setExpenses] = useState([]);
  const [amount, setAmount] = useState("");
  const [item, setItem] = useState("");
  const [category, setCategory] = useState("Food");
  const [error, setError] = useState("");

  const [currency, setCurrency] = useState(null);
  const [ai, setAi] = useState("");
  const [aiError, setAiError] = useState("");
  const [busy, setBusy] = useState(false);

  const request = useCallback(
    (path, opts = {}) =>
      fetch(API + path, {
        ...opts,
        headers: {
          ...(opts.body ? { "Content-Type": "application/json" } : {}),
          ...(token ? { Authorization: "Bearer " + token } : {}),
          ...opts.headers
        }
      }),
    [token]
  );

  const load = useCallback(async () => {
    const r = await request("/api/expenses");
    const d = await r.json();

    if (!r.ok) {
      throw Error(d.message);
    }

    setExpenses(d);
  }, [request]);

  useEffect(() => {
    fetch(API + "/api/currency")
      .then((r) => r.json())
      .then(setCurrency)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!token) return;

    request("/api/auth/me")
      .then(async (r) => {
        const d = await r.json();

        if (!r.ok) {
          throw Error();
        }

        setUser(d.user);
      })
      .catch(() => {
        localStorage.removeItem("pem_token");
        setToken("");
        setUser(null);
      });
  }, [token, request]);

  useEffect(() => {
    if (token && user) {
      load().catch((e) => setError(e.message));
    }
  }, [token, user, load]);

  const auth = async (e) => {
    e.preventDefault();
    setBusy(true);
    setAuthError("");

    try {
      const r = await fetch(API + "/api/auth/" + mode, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ name, email, password })
      });

      const d = await r.json();

      if (!r.ok) {
        throw Error(d.message);
      }

      localStorage.setItem("pem_token", d.token);
      setToken(d.token);
      setUser(d.user);
      setPassword("");
    } catch (e) {
      setAuthError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("pem_token");
    setToken("");
    setUser(null);
    setExpenses([]);
  };

  const add = async (e) => {
    e.preventDefault();

    try {
      const r = await request("/api/expenses", {
        method: "POST",
        body: JSON.stringify({
          name: item,
          amount: Number(amount),
          category
        })
      });

      const d = await r.json();

      if (!r.ok) {
        throw Error(d.message);
      }

      setItem("");
      setAmount("");
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  const del = async (id) => {
    const r = await request("/api/expenses/" + id, {
      method: "DELETE"
    });

    const d = await r.json();

    if (!r.ok) {
      setError(d.message);
    } else {
      load().catch((e) => setError(e.message));
    }
  };

  const analyze = async () => {
    setBusy(true);
    setAiError("");

    try {
      const r = await request("/api/expenses/analyze", {
        method: "POST"
      });

      const d = await r.json();

      if (!r.ok) {
        throw Error(d.message);
      }

      setAi(d.analysis);
    } catch (e) {
      setAiError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const total = expenses.reduce(
    (s, x) => s + Number(x.amount),
    0
  );

  if (!token || !user) {
    return (
      <main className="auth-page">
        <form className="auth-card" onSubmit={auth}>
          <h1>Personal Expense Manager</h1>
          <p className="subtitle">
            Manage your money in one place
          </p>

          <div className="auth-tabs">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={mode === "login" ? "active" : "secondary"}
            >
              Login
            </button>

            <button
              type="button"
              onClick={() => setMode("register")}
              className={mode === "register" ? "active" : "secondary"}
            >
              Register
            </button>
          </div>

          {mode === "register" && (
            <input
              required
              minLength="2"
              maxLength="80"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}

          <input
            required
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <input
            required
            type="password"
            minLength="8"
            maxLength="72"
            placeholder="Password (min 8 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {authError && <p className="error">{authError}</p>}

          <button className="wide-button" disabled={busy}>
            {busy
              ? "Please wait..."
              : mode === "register"
                ? "Create account"
                : "Login"}
          </button>

          <p className="auth-note">
            Your expenses are private and linked to your account.
          </p>
        </form>
      </main>
    );
  }

  return (
    <main className="container">
      <header className="topbar">
        <div>
          <h1>Personal Expense Manager</h1>
          <p className="subtitle">
            Welcome, {user.name} · {user.role}
          </p>
        </div>

        <button className="secondary" onClick={logout}>
          Log out
        </button>
      </header>

      <section className="total-card">
        <p>Total expenses</p>
        <h2>{total.toLocaleString()} KZT</h2>
      </section>

      <section className="currency-card">
        <h2>Currency Exchange Rate</h2>

        {currency ? (
          <>
            <h3>
              1 USD = {Number(currency.rate).toFixed(2)} KZT
            </h3>
            <p>Source: {currency.source}</p>
            <p>Updated: {currency.lastUpdated}</p>
          </>
        ) : (
          <p>Exchange rate unavailable</p>
        )}
      </section>

      <form className="expense-form" onSubmit={add}>
        <h2>Add new expense</h2>

        <input
          required
          maxLength="120"
          placeholder="Expense name"
          value={item}
          onChange={(e) => setItem(e.target.value)}
        />

        <input
          required
          type="number"
          min="0.01"
          step="0.01"
          placeholder="Amount in KZT"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option>Food</option>
          <option>Transport</option>
          <option>Education</option>
          <option>Other</option>
        </select>

        <button className="wide-button">
          Add expense
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      <section className="expense-list">
        <h2>My expenses</h2>

        {expenses.length === 0 ? (
          <p>No expenses yet</p>
        ) : (
          expenses.map((x) => (
            <div className="expense-item" key={x.id}>
              <div>
                <strong>{x.name}</strong>
                <p>{x.category}</p>
              </div>

              <div className="expense-actions">
                <strong>
                  {Number(x.amount).toLocaleString()} KZT
                </strong>

                <button
                  className="delete-button"
                  onClick={() => del(x.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      <section className="ai-card">
        <h2>AI Expense Analysis</h2>
        <p>Get smart advice based on your expenses.</p>

        <button disabled={busy} onClick={analyze}>
          {busy ? "Analyzing..." : "Analyze my expenses"}
        </button>

        {aiError && <p className="error">{aiError}</p>}

        {ai && (
          <div className="ai-result">
            <h3>AI Recommendations</h3>
            <p>{ai}</p>
          </div>
        )}
      </section>
    </main>
  );
}
