// src/controllers/gdprController/gdprController.js
const crypto = require("crypto");
const UserModel = require("../../models/userModel");
const ResumeModel = require("../../models/resumeModel");
const AnalysisModel = require("../../models/analysisModel");
const AuditLogModel = require("../../models/auditLogModel");
const DeletionRequestModel = require("../../models/deletionRequestModel");
const AuditLogger = require("../../utils/auditLogger");
const { safeDel } = require("../../utils/redis");
const {
  sendGdprConfirmationEmail,
  sendGdprDeletionCompleteEmail,
} = require("../../utils/emailService");
const { clerkClient } = require("@clerk/express");
const cancelStripeSubscription = require("../../utils/cancelStripeSubscription");

// ─────────────────────────────────────────
// Right of Access — Data Export
// ─────────────────────────────────────────
exports.gdprDataExportController = async (req, res) => {
  try {
    const userId = req?.user?.clerkUserId;

    const user = await UserModel.findOne({ clerkUserId: userId }).lean();

    if (!user) {
      return res.status(404).json({ status: "fail", data: "User not found" });
    }

    // User, Resumes, AuditLogs
    const [resumes, auditLogs] = await Promise.all([
      ResumeModel.find({ clerkUserId: userId }).lean(),
      AuditLogModel.find({ userId }).sort({ createdAt: -1 }).limit(1000).lean(),
    ]);

    // Resume IDs -> Analysis query
    const resumeIds = resumes.map((r) => r._id);
    const allAnalyses =
      resumeIds.length > 0
        ? await AnalysisModel.find({ resumeId: { $in: resumeIds } }).lean()
        : [];

    // GDPR Export Object
    const gdprData = {
      exportDate: new Date().toISOString(),
      requestedBy: userId,

      profile: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        provider: user.provider,
        createdAt: user.createdAt,
        subscriptionStatus: user.subscription?.status || "free",
        gdprConsent: user.gdprConsent || null,
      },

      resumes: resumes.map((r) => ({
        id: r._id,
        filename: r.originalFilename,
        fileUrl: r.fileUrl,
        uploadedAt: r.createdAt,
        personalInfo: r.resumeSections?.personalInfo || {},
        analysisCount: r.analysisHistory?.length || 0,
      })),

      analyses: allAnalyses.map((a) => ({
        id: a._id,
        resumeId: a.resumeId,
        version: a.version,
        createdAt: a.createdAt,
        provider: a.provider,

        // Scores
        overallScore: a.scores?.overall,
        breakdown: a.breakdown,

        // AI generated insights
        suggestions: a.suggestions,
        salary: a.salary,
        jobFit: a.jobFit,
        careerPaths: a.careerPaths,
      })),

      activityLog: auditLogs.map((log) => ({
        action: log.action,
        resource: log.resource,
        result: log.result,
        timestamp: log.createdAt,
        ipAddress: log.ipAddress,
      })),
    };

    // ── Step 4: Audit log
    await AuditLogger.gdprDataExported(userId, req);

    // ── Step 5: JSON download
    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="gdpr-export-${Date.now()}.json"`,
    );
    return res.status(200).json({ status: "success", data: gdprData });
  } catch (err) {
    console.error("GDPR export error:", err);
    return res.status(500).json({ status: "fail", data: err.message });
  }
};

// ─────────────────────────────────────────
// Right to Erasure — Request
// ─────────────────────────────────────────
exports.gdprDeletionRequestController = async (req, res) => {
  try {
    const userId = req?.user?.clerkUserId;

    // Existing pending request check
    const existing = await DeletionRequestModel.findOne({
      clerkUserId: userId,
      status: "pending",
      expiresAt: { $gt: new Date() },
    });

    if (existing) {
      return res.status(409).json({
        status: "fail",
        data: "A deletion request already exists. Check your email for confirmation link.",
        expiresAt: existing.expiresAt,
      });
    }

    const confirmationCode = crypto.randomBytes(32).toString("hex");
    const shortCode = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await DeletionRequestModel.create({
      clerkUserId: userId,
      confirmationCode,
      shortCode,
      expiresAt,
    });

    // User email
    const user = await UserModel.findOne({ clerkUserId: userId })
      .select("email firstName")
      .lean();

    // Confirmation email
    await sendGdprConfirmationEmail(
      user?.email,
      user?.firstName,
      confirmationCode,
      shortCode,
      expiresAt,
    );

    // Audit log
    await AuditLogger.gdprDeletionRequested(userId, req);

    return res.status(200).json({
      status: "success",
      message: "Deletion request created. Check your email to confirm.",
      expiresAt,
    });
  } catch (err) {
    console.error("GDPR deletion request error:", err);
    return res.status(500).json({ status: "fail", data: err.message });
  }
};

// ─────────────────────────────────────────
// Confirm Deletion
// ─────────────────────────────────────────
exports.gdprDeletionConfirmController = async (req, res) => {
  try {
    const { confirmationCode, shortCode } = req.body;
    const userId = req?.user?.clerkUserId;

    if (!confirmationCode && !shortCode) {
      return res.status(400).json({
        status: "fail",
        data: "confirmationCode or shortCode is required",
      });
    }

    const query = {
      clerkUserId: userId,
      status: "pending",
      expiresAt: { $gt: new Date() },
    };

    if (confirmationCode && confirmationCode.length > 6) {
      query.confirmationCode = confirmationCode;
    } else {
      query.shortCode = shortCode || confirmationCode;
    }

    const deletion = await DeletionRequestModel.findOne(query);

    if (!deletion) {
      return res.status(404).json({
        status: "fail",
        data: "Invalid or expired confirmation code.",
      });
    }

    const user = await UserModel.findOne({ clerkUserId: userId }).lean();
    if (!user) {
      return res.status(404).json({ status: "fail", data: "User not found" });
    }

    // resumeIds
    const resumes = await ResumeModel.find(
      { clerkUserId: userId },
      { _id: 1 },
    ).lean();
    const resumeIds = resumes.map((r) => r._id);

    // ── Resume PII anonymize
    await ResumeModel.updateMany(
      { clerkUserId: userId },
      {
        $set: {
          "resumeSections.personalInfo.fullName": "[ANONYMIZED]",
          "resumeSections.personalInfo.email": "[ANONYMIZED]",
          "resumeSections.personalInfo.phone": "[ANONYMIZED]",
          "resumeSections.personalInfo.location": "[ANONYMIZED]",
          "resumeSections.personalInfo.portfolio": "[ANONYMIZED]",
          "resumeSections.personalInfo.linkedin": "[ANONYMIZED]",
          "resumeSections.personalInfo.github": "[ANONYMIZED]",
          "resumeSections.clnRawText": "[ANONYMIZED]",
          anonymizedAt: new Date(),
        },
      },
    );

    // Analysis PII anonymize
    if (resumeIds.length > 0) {
      await AnalysisModel.updateMany(
        { resumeId: { $in: resumeIds } },
        {
          $set: {
            "resumeSections.personalInfo.fullName": "[ANONYMIZED]",
            "resumeSections.personalInfo.email": "[ANONYMIZED]",
            "resumeSections.personalInfo.phone": "[ANONYMIZED]",
            "resumeSections.personalInfo.location": "[ANONYMIZED]",
            "resumeSections.personalInfo.linkedin": "[ANONYMIZED]",
            "resumeSections.personalInfo.github": "[ANONYMIZED]",
            "resumeSections.personalInfo.portfolio": "[ANONYMIZED]",
            jdText: "[ANONYMIZED]",
          },
        },
      );
    }

    // User PII anonymize
    await UserModel.updateOne(
      { clerkUserId: userId },
      {
        $set: {
          email: `[DELETED-${userId}]`,
          firstName: "[DELETED]",
          lastName: "[DELETED]",
          name: "[DELETED]",
          imageUrl: null,
          gdprConsent: {},
          deletedAt: new Date(),
          anonymizedAt: new Date(),
        },
      },
    );

    // Deletion request complete
    deletion.status = "completed";
    deletion.completedAt = new Date();
    await deletion.save();

    // Redis cache clear
    await Promise.all([
      safeDel(`user:me:${userId}`),
      safeDel(`resumes:${userId}:*`),
      safeDel(`resume:${userId}:*`),
    ]);

    // Cancel Stripe subscription if active
    const stripeResult = await cancelStripeSubscription(user);

    // Clerk delete
    try {
      await clerkClient.users.deleteUser(userId);
    } catch (clerkErr) {
      console.error("Clerk user delete failed:", clerkErr.message);
    }

    //  Email  send
    await sendGdprDeletionCompleteEmail(user.email, user.firstName);

    // ── Audit log
    await AuditLogger.gdprDeletionExecuted(userId, {
      stripeSubscriptionCanceled: stripeResult.canceled,
      stripeSubscriptionId: stripeResult.subscriptionId,
      stripeError: stripeResult.error,
    });

    return res.status(200).json({
      status: "success",
      message: "Your data has been anonymized. You will be logged out.",
    });
  } catch (err) {
    console.error("GDPR deletion confirm error:", err);
    return res.status(500).json({ status: "fail", data: err.message });
  }
};
