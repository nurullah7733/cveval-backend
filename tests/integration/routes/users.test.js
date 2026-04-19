const request = require("supertest");
const app = require("../../../app");
const UserModel = require("../../../src/models/userModel");
const TestFactories = require("../../fixtures/factories");

describe("User Routes", () => {
  beforeEach(async () => {
    await UserModel.create(
      TestFactories.createUser({
        keycloakUserId: "test_user_123",
        email: "nurullah7733@gmail.com",
        role: "user",
      }),
    );
  });

  // GET /me
  describe("GET /api/me", () => {
    it("should return current user", async () => {
      const res = await request(app).get("/api/me");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });

    it("should return cached user on second call", async () => {
      await request(app).get("/api/me");
      const res = await request(app).get("/api/me");
      expect(res.status).toBe(200);
    });

    it("should return 401 without auth", async () => {
      process.env.BYPASS_AUTH = "false";
      const res = await request(app).get("/api/me");
      expect(res.status).toBe(401);
      process.env.BYPASS_AUTH = "true";
    });
  });
});
