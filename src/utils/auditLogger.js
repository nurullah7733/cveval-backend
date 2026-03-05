const AuditLogModel = require("../models/auditLogModel");

const AuditLogger = {
  // Main log function
  log: async ({
    userId,
    action,
    resource,
    resourceId,
    result,
    metadata,
    req,
  }) => {
    try {
      await AuditLogModel.create({
        userId,
        action,
        resource,
        resourceId: resourceId?.toString() || null,
        result,
        metadata: metadata || {},
        ipAddress: req?.ip || null,
        userAgent: req?.headers?.["user-agent"] || null,
      });
    } catch (err) {
      // Silent fail
      console.error("❌ AuditLogger error:", err.message);
    }
  },

  // Shortcuts for common actions
  resumeAnalysisStarted: (userId, resumeId, req) =>
    AuditLogger.log({
      userId,
      action: "resume.analysis.started",
      resource: "Resume",
      resourceId: resumeId,
      result: "pending",
      req,
    }),

  resumeAnalysisCompleted: (userId, resumeId, analysisId, metadata) =>
    AuditLogger.log({
      userId,
      action: "resume.analysis.completed",
      resource: "Analysis",
      resourceId: analysisId,
      result: "success",
      metadata,
    }),

  resumeAnalysisFailed: (userId, resumeId, error) =>
    AuditLogger.log({
      userId,
      action: "resume.analysis.failed",
      resource: "Resume",
      resourceId: resumeId,
      result: "failure",
      metadata: { error },
    }),

  resumeReAnalysisCompleted: (userId, analysisId, metadata) =>
    AuditLogger.log({
      userId,
      action: "resume.reanalysis.completed",
      resource: "Analysis",
      resourceId: analysisId,
      result: "success",
      metadata,
    }),

  resumeDeleted: (userId, resumeId, metadata) =>
    AuditLogger.log({
      userId,
      action: "resume.deleted",
      resource: "Resume",
      resourceId: resumeId,
      result: "success",
      metadata,
    }),

  userCreated: (userId, req) =>
    AuditLogger.log({
      userId,
      action: "user.created",
      resource: "User",
      resourceId: userId,
      result: "success",
      req,
    }),

  gdprDataExported: (userId, req) =>
    AuditLogger.log({
      userId,
      action: "gdpr.data.exported",
      resource: "GDPR",
      resourceId: userId,
      result: "success",
      req,
    }),

  gdprDeletionRequested: (userId, req) =>
    AuditLogger.log({
      userId,
      action: "gdpr.deletion.requested",
      resource: "GDPR",
      resourceId: userId,
      result: "pending",
      req,
    }),

  gdprDeletionExecuted: (userId) =>
    AuditLogger.log({
      userId,
      action: "gdpr.deletion.executed",
      resource: "GDPR",
      resourceId: userId,
      result: "success",
      metadata: { reason: "User requested" },
    }),
};

module.exports = AuditLogger;
