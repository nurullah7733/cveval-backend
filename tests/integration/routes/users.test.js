const request = require("supertest");
const app = require("../../../app");
const UserModel = require("../../../src/models/userModel");
const TestFactories = require("../../fixtures/factories");

// Clerk mock
jest.mock("@clerk/express", () => ({
  clerkMiddleware: () => (req, res, next) => next(),
  getAuth: jest.fn().mockImplementation(() => {
    // BYPASS_AUTH false null return
    if (process.env.BYPASS_AUTH === "false") {
      return { userId: null };
    }
    return { userId: "test_user_123" };
  }),
  clerkClient: {
    users: {
      getUser: jest.fn().mockResolvedValue({
        id: "test_user_123",
        firstName: "John",
        lastName: "Doe",
        emailAddresses: [
          { id: "email_1", emailAddress: "nurullah7733@gmail.com" },
        ],
        primaryEmailAddressId: "email_1",
      }),
      deleteUser: jest.fn().mockResolvedValue(true),
    },
  },
}));

describe("User Routes", () => {
  beforeEach(async () => {
    await UserModel.create(
      TestFactories.createUser({
        clerkUserId: "test_user_123",
        email: "nurullah7733@gmail.com",
        role: "user",
      }),
    );
  });

  // GET /create-user
  describe("GET /api/create-user", () => {
    it("should create or update user", async () => {
      const res = await request(app).get("/api/create-user");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });

    it("should handle user with no external accounts", async () => {
      const { clerkClient } = require("@clerk/express");
      clerkClient.users.getUser.mockResolvedValueOnce({
        id: "test_user_123",
        firstName: "Jane",
        lastName: null,
        username: null,
        imageUrl: null,
        primaryEmailAddressId: null,
        emailAddresses: [],
        externalAccounts: [],
        identities: [],
      });
      const res = await request(app).get("/api/create-user");
      expect(res.status).toBe(200);
    });

    it("should handle user with external account provider", async () => {
      const { clerkClient } = require("@clerk/express");
      clerkClient.users.getUser.mockResolvedValueOnce({
        id: "test_user_123",
        firstName: "John",
        lastName: "Doe",
        username: "johndoe",
        imageUrl: "https://example.com/image.jpg",
        primaryEmailAddressId: "email_1",
        emailAddresses: [{ id: "email_1", emailAddress: "john@gmail.com" }],
        externalAccounts: [{ provider: "google" }],
        identities: [],
      });
      const res = await request(app).get("/api/create-user");
      expect(res.status).toBe(200);
    });

    it("should return 401 when userId missing", async () => {
      const { getAuth } = require("@clerk/express");
      getAuth.mockReturnValueOnce({ userId: null });
      process.env.BYPASS_AUTH = "false";
      const res = await request(app).get("/api/create-user");
      expect(res.status).toBe(401);
      process.env.BYPASS_AUTH = "true";
    });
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
  });
});
