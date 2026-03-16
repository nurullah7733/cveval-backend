const request = require("supertest");
const app = require("../../../app");
const UserModel = require("../../../src/models/userModel");
const TestFactories = require("../../fixtures/factories");

jest.mock("@clerk/express", () => ({
  clerkMiddleware: () => (req, res, next) => next(),
  getAuth: jest.fn().mockImplementation(() => {
    // BYPASS_AUTH false to be null return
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

describe("GDPR Routes", () => {
  let testUser;

  beforeEach(async () => {
    testUser = await UserModel.create(
      TestFactories.createUser({
        clerkUserId: "test_user_123", // BYPASS_AUTH এর userId
        email: "nurullah7733@gmail.com",
      }),
    );
  });

  // Data Export
  describe("GET /api/data-export", () => {
    it("should return user data export", async () => {
      const res = await request(app).get("/api/data-export");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });

    it("should return 401 without auth", async () => {
      // BYPASS_AUTH বন্ধ করি temporarily
      process.env.BYPASS_AUTH = "false";
      const res = await request(app).get("/api/data-export");
      expect(res.status).toBe(401);
      process.env.BYPASS_AUTH = "true";
    });
  });

  // Deletion Request
  describe("POST /api/data-delete/request", () => {
    it("should create deletion request", async () => {
      const res = await request(app).post("/api/data-delete/request");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });

    it("should not create duplicate deletion request", async () => {
      await request(app).post("/api/data-delete/request");
      const res = await request(app).post("/api/data-delete/request");
      expect(res.status).toBe(409);
    });
  });

  // Deletion Confirm — wrong code
  describe("POST /api/data-delete/confirm", () => {
    it("should return error with invalid confirmation code", async () => {
      const res = await request(app)
        .post("/api/data-delete/confirm")
        .send({ confirmationCode: "invalid-code-123" });
      expect(res.status).toBe(404);
    });
  });

  // Data Export — details check
  it("should return exported data with correct structure", async () => {
    const res = await request(app).get("/api/data-export");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty("profile");
    expect(res.body.data).toHaveProperty("resumes");
    expect(res.body.data).toHaveProperty("analyses");
    expect(res.body.data).toHaveProperty("activityLog");
  });

  // Deletion confirm — valid code
  it("should confirm deletion with valid code", async () => {
    // First request deletion
    await request(app).post("/api/data-delete/request");

    // Get confirmation code from DB
    const DeletionRequest = require("../../../src/models/deletionRequestModel");
    const request_ = await DeletionRequest.findOne({
      clerkUserId: "test_user_123",
    });

    const res = await request(app)
      .post("/api/data-delete/confirm")
      .send({ confirmationCode: request_.confirmationCode });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
  });

  // User not found case
  it("should return 404 when user not found in data-export", async () => {
    // user delete করি
    await UserModel.deleteMany({});
    const res = await request(app).get("/api/data-export");
    expect(res.status).toBe(404);
  });
});
