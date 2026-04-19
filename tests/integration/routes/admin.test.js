const request = require("supertest");
const app = require("../../../app");
const UserModel = require("../../../src/models/userModel");
const TestFactories = require("../../fixtures/factories");

describe("Admin Routes", () => {
  // Helper — test_user_123 কে admin/superadmin করা
  async function makeAdmin(role = "admin") {
    await UserModel.findOneAndUpdate(
      { keycloakUserId: "test_user_123" },
      { role },
    );
  }

  beforeEach(async () => {
    // Default: normal user
    await UserModel.create(
      TestFactories.createUser({
        keycloakUserId: "test_user_123",
        email: "nurullah7733@gmail.com",
        role: "user",
      }),
    );
  });

  // ✅ Unauthenticated
  describe("Unauthenticated", () => {
    beforeEach(() => {
      process.env.BYPASS_AUTH = "false";
    });
    afterEach(() => {
      process.env.BYPASS_AUTH = "true";
    });

    it("GET /api/admin/stats → 401", async () => {
      const res = await request(app).get("/api/admin/stats");
      expect(res.status).toBe(401);
    });
  });

  // ✅ Normal user — 403
  describe("Normal user (no admin role)", () => {
    it("GET /api/admin/stats → 403", async () => {
      const res = await request(app).get("/api/admin/stats");
      expect(res.status).toBe(403);
    });

    it("GET /api/admin/users → 403", async () => {
      const res = await request(app).get("/api/admin/users");
      expect(res.status).toBe(403);
    });

    it("GET /api/admin/audit-logs → 403", async () => {
      const res = await request(app).get("/api/admin/audit-logs");
      expect(res.status).toBe(403);
    });

    it("GET /api/admin/deleted-users → 403", async () => {
      const res = await request(app).get("/api/admin/deleted-users");
      expect(res.status).toBe(403);
    });

    it("GET /api/admin/gdpr-deletion-requests → 403", async () => {
      const res = await request(app).get("/api/admin/gdpr-deletion-requests");
      expect(res.status).toBe(403);
    });

    it("GET /api/admin/admins → 403", async () => {
      const res = await request(app).get("/api/admin/admins");
      expect(res.status).toBe(403);
    });
  });

  // ✅ Admin user
  describe("Admin user", () => {
    beforeEach(async () => await makeAdmin("admin"));

    it("GET /api/admin/stats → 200", async () => {
      const res = await request(app).get("/api/admin/stats");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
      expect(res.body.data).toHaveProperty("totalActiveUsers");
      expect(res.body.data).toHaveProperty("totalResumes");
      expect(res.body.data).toHaveProperty("proUsers");
    });

    it("GET /api/admin/users → 200", async () => {
      const res = await request(app)
        .get("/api/admin/users")
        .query({ page: 1, limit: 10 });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });

    it("GET /api/admin/audit-logs → 200", async () => {
      const res = await request(app)
        .get("/api/admin/audit-logs")
        .query({ page: 1, limit: 10 });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });

    it("GET /api/admin/deleted-users → 200", async () => {
      const res = await request(app)
        .get("/api/admin/deleted-users")
        .query({ page: 1, limit: 10 });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });

    it("GET /api/admin/gdpr-deletion-requests → 200", async () => {
      const res = await request(app)
        .get("/api/admin/gdpr-deletion-requests")
        .query({ page: 1, limit: 10 });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });

    // admin → admins list 403 (superadmin only)
    it("GET /api/admin/admins → 403 for admin role", async () => {
      const res = await request(app).get("/api/admin/admins");
      expect(res.status).toBe(403);
    });
  });

  // ✅ Superadmin user
  describe("Superadmin user", () => {
    beforeEach(async () => await makeAdmin("superadmin"));

    it("GET /api/admin/admins → 200", async () => {
      const res = await request(app).get("/api/admin/admins");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });

    it("POST /api/admin/create-admin → 400 without targetUserId", async () => {
      const res = await request(app).post("/api/admin/create-admin").send({});
      expect(res.status).toBe(400);
    });

    it("POST /api/admin/create-admin → 404 for non-existent user", async () => {
      const res = await request(app)
        .post("/api/admin/create-admin")
        .send({ email: "non_existent@example.com" });
      expect(res.status).toBe(404);
    });

    it("POST /api/admin/create-admin → 200 for existing user", async () => {
      // target user বানাই
      await UserModel.create(
        TestFactories.createUser({
          keycloakUserId: "target_user_123",
          email: "target@example.com",
          role: "user",
        }),
      );
      const res = await request(app)
        .post("/api/admin/create-admin")
        .send({ email: "target@example.com" });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });

    it("POST /api/admin/remove-admin → 400 for self revoke", async () => {
      const res = await request(app)
        .post("/api/admin/remove-admin")
        .send({ keycloakUserId: "test_user_123" });
      expect(res.status).toBe(400);
    });

    it("POST /api/admin/remove-admin → 404 for non-existent user", async () => {
      const res = await request(app)
        .post("/api/admin/remove-admin")
        .send({ keycloakUserId: "non_existent_user" });
      expect(res.status).toBe(404);
    });
  });
});
