const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    action: { type: String, required: true },
    // Examples:
    // resume.analysis.started
    // resume.analysis.completed
    // resume.analysis.failed
    // resume.reanalysis.completed
    // resume.deleted
    // gdpr.data.exported
    // gdpr.deletion.requested
    // gdpr.deletion.executed
    // user.created
    // user.login

    resource: {
      type: String,
      enum: ["Resume", "Analysis", "User", "GDPR", "Job"],
      required: true,
    },
    resourceId: { type: String, default: null },

    result: {
      type: String,
      enum: ["success", "failure", "pending"],
      required: true,
    },

    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    // Extra info: score, processingTime, error, deletedVersions etc.

    ipAddress: { type: String, default: null },
    userAgent: { type: String, default: null },
  },
  { versionKey: false, timestamps: true },
);

// 7 year retention
// TTL index — 7 years after that auto delete
auditLogSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 7 * 365 * 24 * 60 * 60 },
);

// Query fast
auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1 });
auditLogSchema.index({ resource: 1, resourceId: 1 });

const AuditLogModel = mongoose.model("auditlogs", auditLogSchema);
module.exports = AuditLogModel;
