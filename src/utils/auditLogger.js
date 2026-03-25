const AuditLogModel = require("../models/auditLogModel");

const getClientIp = (req) => {
  if (!req) return null;
  const forwarded =
    req.headers?.["cf-connecting-ip"] ||
    req.headers?.["x-real-ip"] ||
    req.headers?.["x-forwarded-for"];
  if (forwarded) {
    // x-forwarded-for can be comma-separated, take the first (real client)
    return forwarded.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || null;
};

const AuditLogger = {
  // Main log function
  log: async ({
    userId,
    action,
    resource,
    resourceId,
    result,
    severity,
    source,
    correlationId,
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
        severity: severity || "info",
        source: source || "api",
        correlationId: correlationId || null,
        metadata: metadata || {},
        ipAddress: getClientIp(req),
        userAgent: req?.headers?.["user-agent"] || null,
      });
    } catch (err) {
      // Silent fail
      console.error("AuditLogger error:", err.message);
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
      severity: "info",
      source: "api",
      req,
    }),

  resumeAnalysisCompleted: (userId, resumeId, analysisId, metadata) =>
    AuditLogger.log({
      userId,
      action: "resume.analysis.completed",
      resource: "Analysis",
      resourceId: analysisId,
      result: "success",
      severity: "info",
      source: "worker",
      metadata,
    }),

  resumeAnalysisFailed: (userId, resumeId, error) =>
    AuditLogger.log({
      userId,
      action: "resume.analysis.failed",
      resource: "Resume",
      resourceId: resumeId,
      result: "failure",
      severity: "warning",
      source: "worker",
      metadata: { error },
    }),

  resumeReAnalysisCompleted: (userId, analysisId, metadata) =>
    AuditLogger.log({
      userId,
      action: "resume.reanalysis.completed",
      resource: "Analysis",
      resourceId: analysisId,
      result: "success",
      severity: "info",
      source: "worker",
      metadata,
    }),

  resumeDeleted: (userId, resumeId, metadata) =>
    AuditLogger.log({
      userId,
      action: "resume.deleted",
      resource: "Resume",
      resourceId: resumeId,
      result: "success",
      severity: "info",
      source: "api",
      metadata,
    }),

  userCreated: (userId, req) =>
    AuditLogger.log({
      userId,
      action: "user.created",
      resource: "User",
      resourceId: userId,
      result: "success",
      severity: "info",
      source: "api",
      req,
    }),

  gdprDataExported: (userId, req) =>
    AuditLogger.log({
      userId,
      action: "gdpr.data.exported",
      resource: "GDPR",
      resourceId: userId,
      result: "success",
      severity: "info",
      source: "api",
      req,
    }),

  gdprDeletionRequested: (userId, req) =>
    AuditLogger.log({
      userId,
      action: "gdpr.deletion.requested",
      resource: "GDPR",
      resourceId: userId,
      result: "pending",
      severity: "critical",
      source: "api",
      req,
    }),

  gdprDeletionExecuted: (userId, metadata = {}) =>
    AuditLogger.log({
      userId,
      action: "gdpr.deletion.executed",
      resource: "GDPR",
      resourceId: userId,
      result: "success",
      severity: "critical",
      source: "api",
      metadata: { reason: "User requested", ...metadata },
    }),

  // Admin shortcuts
  adminRoleGranted: (adminUserId, targetEmail, oldRole, newRole, req) =>
    AuditLogger.log({
      userId: adminUserId,
      action: "admin.role.granted",
      resource: "Admin",
      resourceId: targetEmail,
      result: "success",
      severity: "critical",
      source: "admin",
      metadata: { grantedBy: adminUserId, oldRole, newRole },
      req,
    }),

  adminRoleRevoked: (adminUserId, targetUserId, oldRole, req) =>
    AuditLogger.log({
      userId: adminUserId,
      action: "admin.role.revoked",
      resource: "Admin",
      resourceId: targetUserId,
      result: "success",
      severity: "critical",
      source: "admin",
      metadata: { revokedBy: adminUserId, oldRole, newRole: "user" },
      req,
    }),
};

module.exports = AuditLogger;
