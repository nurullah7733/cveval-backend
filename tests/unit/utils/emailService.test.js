const {
  sendAnalysisCompleteEmail,
  sendReAnalysisCompleteEmail,
  sendAnalysisFailedEmail,
  sendGdprConfirmationEmail,
  sendGdprDeletionCompleteEmail,
} = require("../../../src/utils/emailService");

// Resend mock
jest.mock("resend", () => {
  return {
    Resend: jest.fn().mockImplementation(() => ({
      emails: {
        send: jest
          .fn()
          .mockResolvedValue({ data: { id: "mock-email-id" }, error: null }),
      },
    })),
  };
});

describe("emailService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EMAIL_FROM = "test@example.com";
    process.env.FRONTEND_URL = "https://example.com";
    process.env.RESEND_API_KEY = "test-key";
  });

  // sendAnalysisCompleteEmail
  describe("sendAnalysisCompleteEmail()", () => {
    it("should send email successfully", async () => {
      await expect(
        sendAnalysisCompleteEmail("user@example.com", "John", {
          scores: { overall: 85 },
          filename: "cv.pdf",
          resumeId: "123",
        }),
      ).resolves.not.toThrow();
    });

    it("should skip if email is null", async () => {
      await expect(
        sendAnalysisCompleteEmail(null, "John", {}),
      ).resolves.not.toThrow();
    });

    it("should skip if email is undefined", async () => {
      await expect(
        sendAnalysisCompleteEmail(undefined, "John", {}),
      ).resolves.not.toThrow();
    });
  });

  // sendReAnalysisCompleteEmail
  describe("sendReAnalysisCompleteEmail()", () => {
    it("should send email successfully", async () => {
      await expect(
        sendReAnalysisCompleteEmail("user@example.com", "John", {
          scores: { overall: 90 },
          version: 2,
          resumeId: "123",
        }),
      ).resolves.not.toThrow();
    });

    it("should skip if email is null", async () => {
      await expect(
        sendReAnalysisCompleteEmail(null, "John", {}),
      ).resolves.not.toThrow();
    });
  });

  // sendAnalysisFailedEmail
  describe("sendAnalysisFailedEmail()", () => {
    it("should send failed email successfully", async () => {
      await expect(
        sendAnalysisFailedEmail("user@example.com", "John", "cv.pdf"),
      ).resolves.not.toThrow();
    });

    it("should skip if email is null", async () => {
      await expect(
        sendAnalysisFailedEmail(null, "John", "cv.pdf"),
      ).resolves.not.toThrow();
    });
  });

  // sendGdprConfirmationEmail
  describe("sendGdprConfirmationEmail()", () => {
    it("should send GDPR confirmation email", async () => {
      await expect(
        sendGdprConfirmationEmail(
          "user@example.com",
          "John",
          "confirm-code-123",
          new Date(Date.now() + 86400000),
        ),
      ).resolves.not.toThrow();
    });

    it("should skip if email is null", async () => {
      await expect(
        sendGdprConfirmationEmail(null, "John", "code", new Date()),
      ).resolves.not.toThrow();
    });
  });

  // sendGdprDeletionCompleteEmail
  describe("sendGdprDeletionCompleteEmail()", () => {
    it("should send deletion complete email", async () => {
      await expect(
        sendGdprDeletionCompleteEmail("user@example.com", "John"),
      ).resolves.not.toThrow();
    });

    it("should skip if email is null", async () => {
      await expect(
        sendGdprDeletionCompleteEmail(null, "John"),
      ).resolves.not.toThrow();
    });
  });
});
