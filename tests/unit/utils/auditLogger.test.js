const AuditLogger = require("../../../src/utils/auditLogger");

// AuditLog model mock
jest.mock("../../../src/models/auditLogModel", () => ({
  create: jest.fn().mockResolvedValue({ _id: "mock-audit-id" }),
}));

const AuditLog = require("../../../src/models/auditLogModel");

describe("AuditLogger", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // resumeAnalysisStarted
  describe("resumeAnalysisStarted()", () => {
    it("should create audit log", async () => {
      await AuditLogger.resumeAnalysisStarted("user_123", "resume_123");
      expect(AuditLog.create).toHaveBeenCalledTimes(1);
    });

    it("should log correct action", async () => {
      await AuditLogger.resumeAnalysisStarted("user_123", "resume_123");
      const callArg = AuditLog.create.mock.calls[0][0];
      expect(callArg.action).toBe("resume.analysis.started");
    });

    it("should not throw if DB fails", async () => {
      AuditLog.create.mockRejectedValueOnce(new Error("DB error"));
      await expect(
        AuditLogger.resumeAnalysisStarted("user_123", "resume_123"),
      ).resolves.not.toThrow();
    });
  });

  // resumeAnalysisCompleted
  describe("resumeAnalysisCompleted()", () => {
    it("should create audit log with metadata", async () => {
      await AuditLogger.resumeAnalysisCompleted(
        "user_123",
        "resume_123",
        "analysis_123",
        { score: 85, provider: "mistral" },
      );
      expect(AuditLog.create).toHaveBeenCalledTimes(1);
      const callArg = AuditLog.create.mock.calls[0][0];
      expect(callArg.action).toBe("resume.analysis.completed");
      expect(callArg.result).toBe("success");
    });
  });

  // resumeAnalysisFailed
  describe("resumeAnalysisFailed()", () => {
    it("should log failure result", async () => {
      await AuditLogger.resumeAnalysisFailed(
        "user_123",
        "resume_123",
        "LLM error",
      );
      const callArg = AuditLog.create.mock.calls[0][0];
      expect(callArg.result).toBe("failure");
    });
  });

  // resumeDeleted
  describe("resumeDeleted()", () => {
    it("should log resume deletion", async () => {
      await AuditLogger.resumeDeleted("user_123", "resume_123");
      expect(AuditLog.create).toHaveBeenCalledTimes(1);
      const callArg = AuditLog.create.mock.calls[0][0];
      expect(callArg.resource).toBe("Resume");
    });
  });

  // gdprDataExported
  describe("gdprDataExported()", () => {
    it("should log GDPR export", async () => {
      await AuditLogger.gdprDataExported("user_123");
      const callArg = AuditLog.create.mock.calls[0][0];
      expect(callArg.action).toBe("gdpr.data.exported");
    });
  });

  // gdprDeletionRequested
  describe("gdprDeletionRequested()", () => {
    it("should log GDPR deletion request", async () => {
      await AuditLogger.gdprDeletionRequested("user_123");
      const callArg = AuditLog.create.mock.calls[0][0];
      expect(callArg.action).toBe("gdpr.deletion.requested");
    });
  });

  // gdprDeletionExecuted
  describe("gdprDeletionExecuted()", () => {
    it("should log GDPR deletion execution", async () => {
      await AuditLogger.gdprDeletionExecuted("user_123");
      const callArg = AuditLog.create.mock.calls[0][0];
      expect(callArg.action).toBe("gdpr.deletion.executed");
    });
  });
});
