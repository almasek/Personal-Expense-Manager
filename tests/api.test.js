
import test from "node:test";
import assert from "node:assert/strict";

const API = process.env.API_URL || "http://localhost:5000";

async function request(path, options = {}) {
  return fetch(API + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers
    }
  });
}

test("Personal Expense Manager API", async () => {
  const email = `test${Date.now()}@example.com`;
  const password = "TestPassword123";
  let token;
  let expenseId;

  // Registration validation
  let response = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "A",
      email,
      password
    })
  });

  assert.equal(response.status, 400);

  // Successful registration
  response = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Test User",
      email,
      password
    })
  });

  assert.equal(response.status, 201);

  let data = await response.json();
  token = data.token;

  assert.ok(token);
  assert.equal(data.user.email, email);

  const authHeaders = {
    Authorization: `Bearer ${token}`
  };

  // Wrong password
  response = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email,
      password: "WrongPassword123"
    })
  });

  assert.equal(response.status, 401);

  // Successful login
  response = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email,
      password
    })
  });

  assert.equal(response.status, 200);

  // Protected route without token
  response = await request("/api/expenses");

  assert.equal(response.status, 401);

  // Protected route with invalid token
  response = await request("/api/expenses", {
    headers: {
      Authorization: "Bearer invalid-token"
    }
  });

  assert.equal(response.status, 401);

  // Invalid expense validation
  response = await request("/api/expenses", {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      name: "",
      amount: -100,
      category: "Food"
    })
  });

  assert.equal(response.status, 400);

  // Create expense
  response = await request("/api/expenses", {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      name: "Test Food",
      amount: 1500,
      category: "Food"
    })
  });

  assert.equal(response.status, 201);

  data = await response.json();
  expenseId = data.id;

  assert.equal(data.name, "Test Food");
  assert.equal(Number(data.amount), 1500);

  // Read expenses
  response = await request("/api/expenses", {
    headers: authHeaders
  });

  assert.equal(response.status, 200);

  data = await response.json();
  assert.ok(data.some(expense => expense.id === expenseId));

  // Invalid update validation
  response = await request(`/api/expenses/${expenseId}`, {
    method: "PATCH",
    headers: authHeaders,
    body: JSON.stringify({
      amount: -50
    })
  });

  assert.equal(response.status, 400);

  // Update expense
  response = await request(`/api/expenses/${expenseId}`, {
    method: "PATCH",
    headers: authHeaders,
    body: JSON.stringify({
      name: "Updated Food",
      amount: 2000,
      category: "Education"
    })
  });

  assert.equal(response.status, 200);

  data = await response.json();
  assert.equal(data.name, "Updated Food");
  assert.equal(Number(data.amount), 2000);

  // Delete expense
  response = await request(`/api/expenses/${expenseId}`, {
    method: "DELETE",
    headers: authHeaders
  });

  assert.equal(response.status, 200);

  // Verify deletion
  response = await request("/api/expenses", {
    headers: authHeaders
  });

  assert.equal(response.status, 200);

  data = await response.json();
  assert.ok(!data.some(expense => expense.id === expenseId));

  console.log("All API integration checks passed!");
});
