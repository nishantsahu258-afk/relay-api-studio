process.env.JWT_SECRET = process.env.JWT_SECRET || "relay_test_secret";

const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const { app } = require("../server");
const memory = require("../store/memory");

test.beforeEach(() => {
  memory.reset();
});

async function signup(email = "ada@relay.dev") {
  const response = await request(app)
    .post("/api/auth/signup")
    .send({ name: "Ada Lovelace", email, password: "relay-pass-2026" });
  assert.equal(response.status, 201);
  return response.body.token;
}

const sampleCollections = [
  {
    id: "col-1",
    name: "Users",
    description: "Directory",
    open: true,
    folders: [{ id: "fld-1", name: "Auth", parentId: null, open: true }],
    requests: [
      {
        id: "req-1",
        folderId: "fld-1",
        name: "List users",
        method: "GET",
        url: "https://example.com/users",
        headers: [],
        body: "",
        bodyType: "none",
      },
    ],
  },
];

test("health endpoint reports the active persistence mode", async () => {
  const response = await request(app).get("/api/health");
  assert.equal(response.status, 200);
  assert.equal(response.body.ok, true);
  assert.equal(response.body.persistence, "memory");
});

test("signup, duplicate signup, login and me", async () => {
  const signupResponse = await request(app).post("/api/auth/signup").send({
    name: "Ada Lovelace",
    email: "ada@relay.dev",
    password: "relay-pass-2026",
  });
  assert.equal(signupResponse.status, 201);
  assert.ok(signupResponse.body.token);
  assert.equal(signupResponse.body.user.email, "ada@relay.dev");
  assert.equal(signupResponse.body.user.passwordHash, undefined);

  const duplicate = await request(app).post("/api/auth/signup").send({
    name: "Ada Again",
    email: "ada@relay.dev",
    password: "relay-pass-2026",
  });
  assert.equal(duplicate.status, 409);

  const wrong = await request(app)
    .post("/api/auth/login")
    .send({ email: "ada@relay.dev", password: "not-the-password" });
  assert.equal(wrong.status, 401);

  const login = await request(app)
    .post("/api/auth/login")
    .send({ email: "ada@relay.dev", password: "relay-pass-2026" });
  assert.equal(login.status, 200);

  const me = await request(app)
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${login.body.token}`);
  assert.equal(me.status, 200);
  assert.equal(me.body.user.name, "Ada Lovelace");
});

test("workspace routes require auth and isolate users", async () => {
  const anonymous = await request(app).get("/api/workspaces");
  assert.equal(anonymous.status, 401);

  const token = await signup();
  const created = await request(app)
    .post("/api/workspaces")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "My App",
      collections: sampleCollections,
      environments: [
        {
          id: "env-1",
          name: "Development",
          color: "#8bd39a",
          variables: [{ id: "v1", key: "base_url", value: "https://example.com" }],
        },
      ],
      activeEnvironmentId: "env-1",
    });
  assert.equal(created.status, 201);
  assert.equal(created.body.workspace.name, "My App");
  assert.equal(created.body.workspace.isDefault, true);
  assert.equal(created.body.workspace.collections[0].folders[0].name, "Auth");
  assert.equal(created.body.workspace.collections[0].requests[0].folderId, "fld-1");

  const id = created.body.workspace.id;
  const list = await request(app)
    .get("/api/workspaces")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.workspaces.length, 1);

  const updated = await request(app)
    .put(`/api/workspaces/${id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "My App v2", collections: [] });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.workspace.name, "My App v2");
  assert.equal(updated.body.workspace.collections.length, 0);

  const otherToken = await signup("grace@relay.dev");
  const forbidden = await request(app)
    .get(`/api/workspaces/${id}`)
    .set("Authorization", `Bearer ${otherToken}`);
  assert.equal(forbidden.status, 404);
});

test("mock endpoints support multiple ordered rules and reject unknown ids", async () => {
  const token = await signup();

  const created = await request(app)
    .post("/api/endpoints")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Checkout ingress",
      endpointId: "ep_test1234",
      rules: [
        {
          headerKey: "x-mode",
          headerValue: "fail",
          statusCode: 500,
          delayMs: 0,
          responseBody: '{"boom":true}',
        },
        {
          headerKey: "x-mode",
          headerValue: "created",
          statusCode: 201,
          delayMs: 0,
          responseBody: '{"created":true}',
        },
      ],
    });
  assert.equal(created.status, 201);
  assert.equal(created.body.endpoint.endpointId, "ep_test1234");
  assert.equal(created.body.endpoint.rules.length, 2);

  const list = await request(app)
    .get("/api/endpoints")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.ok(
    list.body.endpoints.some((endpoint) => endpoint.endpointId === "ep_9x2k1")
  );
  assert.ok(
    list.body.endpoints.some((endpoint) => endpoint.endpointId === "ep_test1234")
  );

  const noHeader = await request(app)
    .post("/api/mock/ep_test1234")
    .send({ ok: true });
  assert.equal(noHeader.status, 200);
  assert.equal(noHeader.body.ok, true);

  const failed = await request(app)
    .post("/api/mock/ep_test1234")
    .set("x-mode", "fail")
    .send({ ok: true });
  assert.equal(failed.status, 500);
  assert.equal(failed.body.boom, true);

  const createdRule = await request(app)
    .post("/api/mock/ep_test1234")
    .set("x-mode", "created")
    .send({ ok: true });
  assert.equal(createdRule.status, 201);
  assert.equal(createdRule.body.created, true);

  const unknown = await request(app).post("/api/mock/ep_missing").send({});
  assert.equal(unknown.status, 404);

  // The legacy rule writer must ignore an endpointId supplied in the body.
  const legacy = await request(app)
    .put("/api/endpoints/ep_test1234/rules")
    .set("Authorization", `Bearer ${token}`)
    .send({
      endpointId: "ep_victim01",
      headerKey: "x-mode",
      headerValue: "legacy",
      statusCode: 418,
      delayMs: 0,
      responseBody: '{"legacy":true}',
    });
  assert.equal(legacy.status, 200);
  assert.equal(legacy.body.rule.statusCode, 418);
  assert.equal(memory.endpoints.has("ep_victim01"), false);

  const victim = await request(app).post("/api/mock/ep_victim01").send({});
  assert.equal(victim.status, 404);

  const otherToken = await signup("grace@relay.dev");
  const forbidden = await request(app)
    .put("/api/endpoints/ep_test1234")
    .set("Authorization", `Bearer ${otherToken}`)
    .send({ name: "stolen" });
  assert.equal(forbidden.status, 403);
});

test("proxy rejects invalid targets and methods", async () => {
  const badUrl = await request(app)
    .post("/api/proxy")
    .send({ method: "GET", url: "not-a-url" });
  assert.equal(badUrl.status, 400);

  const badProtocol = await request(app)
    .post("/api/proxy")
    .send({ method: "GET", url: "file:///etc/passwd" });
  assert.equal(badProtocol.status, 400);

  const badMethod = await request(app)
    .post("/api/proxy")
    .send({ method: "TRACE", url: "https://example.com" });
  assert.equal(badMethod.status, 400);
});

test("SSE refuses unknown endpoints", async () => {
  const response = await request(app).get("/api/stream/ep_missing");
  assert.equal(response.status, 404);
});
