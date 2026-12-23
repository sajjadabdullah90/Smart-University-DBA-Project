const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { requireAuth, requireAdmin } = require("../auth");

process.env.JWT_SECRET = "unit-test-secret-that-is-long-enough";

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test("requireAuth rejects requests without a bearer token", () => {
  const req = { headers: {} };
  const res = createResponse();
  let nextCalled = false;

  requireAuth(req, res, () => { nextCalled = true; });

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { message: "Login required." });
  assert.equal(nextCalled, false);
});

test("requireAuth rejects malformed or invalid tokens", () => {
  const req = { headers: { authorization: "Bearer not-a-valid-token" } };
  const res = createResponse();
  let nextCalled = false;

  requireAuth(req, res, () => { nextCalled = true; });

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { message: "Session expired. Please log in again." });
  assert.equal(nextCalled, false);
});

test("requireAuth rejects expired tokens", () => {
  const token = jwt.sign({ id: 7, username: "faculty", role: "FACULTY" },
    process.env.JWT_SECRET, { expiresIn: -1 });
  const req = { headers: { authorization: `Bearer ${token}` } };
  const res = createResponse();
  let nextCalled = false;

  requireAuth(req, res, () => { nextCalled = true; });

  assert.equal(res.statusCode, 401);
  assert.equal(nextCalled, false);
});

test("requireAuth attaches the verified identity and continues", () => {
  const identity = { id: 12, username: "admin", role: "ADMIN" };
  const token = jwt.sign(identity, process.env.JWT_SECRET, { expiresIn: "5m" });
  const req = { headers: { authorization: `Bearer ${token}` } };
  const res = createResponse();
  let nextCalled = false;

  requireAuth(req, res, () => { nextCalled = true; });

  assert.equal(req.user.id, identity.id);
  assert.equal(req.user.username, identity.username);
  assert.equal(req.user.role, identity.role);
  assert.equal(typeof req.user.iat, "number");
  assert.equal(typeof req.user.exp, "number");
  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
});

test("requireAdmin rejects non-admin users", () => {
  const req = { user: { username: "faculty", role: "FACULTY" } };
  const res = createResponse();
  let nextCalled = false;

  requireAdmin(req, res, () => { nextCalled = true; });

  assert.equal(res.statusCode, 403);
  assert.deepEqual(res.body, { message: "Admin access required." });
  assert.equal(nextCalled, false);
});

test("requireAdmin allows administrators", () => {
  const req = { user: { username: "admin", role: "ADMIN" } };
  const res = createResponse();
  let nextCalled = false;

  requireAdmin(req, res, () => { nextCalled = true; });

  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
});
