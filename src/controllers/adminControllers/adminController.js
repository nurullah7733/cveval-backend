// src/controllers/adminController/adminController.js
const UserModel = require("../../models/userModel");
const AuditLogModel = require("../../models/auditLogModel");
const DeletionRequest = require("../../models/deletionRequestModel");
const resumeModel = require("../../models/resumeModel");
const AnalysisModel = require("../../models/analysisModel");
const AuditLogger = require("../../utils/auditLogger");

// Deleted users list
exports.getDeletedUsersController = async (req, res) => {
  let pageNo = Number(req.query.page);
  if (pageNo < 1) pageNo = 1;
  let perPage = Number(req.query.limit);
  let searchKeyword = req.query.search;
  let skipRow = (pageNo - 1) * perPage;

  try {
    let filter = {};
    if (searchKeyword != "0" && searchKeyword != null) {
      filter.$or = [{ keycloakUserId: { $regex: searchKeyword, $options: "i" } }];
    }
    let data = await UserModel.aggregate([
      { $match: { deletedAt: { $ne: null } } },
      { $match: filter },
      { $sort: { deletedAt: -1 } },
      {
        $facet: {
          total: [{ $count: "count" }],
          rows: [{ $skip: skipRow }, { $limit: perPage }],
        },
      },
    ]);

    return res.status(200).json({
      status: "success",
      data: data,
    });
  } catch (err) {
    return res.status(500).json({ status: "fail", data: err.message });
  }
};

// GDPR deletion requests list
exports.getGdprDeletionRequestsController = async (req, res) => {
  let pageNo = Number(req.query.page);
  if (pageNo < 1) pageNo = 1;
  let perPage = Number(req.query.limit);
  let searchKeyword = req.query.search;
  let skipRow = (pageNo - 1) * perPage;
  const status = req.query.status; // pending | completed | expired

  try {
    let filter = {};
    if (searchKeyword != "0" && searchKeyword != null) {
      filter.$or = [{ keycloakUserId: { $regex: searchKeyword, $options: "i" } }];
    }

    const requestsData = await DeletionRequest.aggregate([
      {
        $match: { status: status ? status : "pending" },
      },
      { $match: filter },
      { $sort: { requestedAt: -1 } },
      {
        $facet: {
          total: [{ $count: "count" }],
          rows: [{ $skip: skipRow }, { $limit: perPage }],
        },
      },
    ]);

    return res.status(200).json({
      status: "success",
      data: requestsData,
    });
  } catch (err) {
    return res.status(500).json({ status: "fail", data: err.message });
  }
};

// All audit logs with filter
exports.getAuditLogsController = async (req, res) => {
  let pageNo = Number(req.query.page);
  if (pageNo < 1) pageNo = 1;
  let perPage = Number(req.query.limit);
  let searchKeyword = req.query.search;
  let skipRow = (pageNo - 1) * perPage;

  try {
    const { userId, action, result, severity, source, resource, from, to } =
      req.query;

    const filter = {};
    if (userId) filter.userId = userId;
    if (action) filter.action = action;
    if (result) filter.result = result;
    if (severity) filter.severity = severity;
    if (source) filter.source = source;
    if (resource) filter.resource = resource;
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }
    if (searchKeyword != "0" && searchKeyword != null) {
      filter.$or = [
        { userId: { $regex: searchKeyword, $options: "i" } },
        { action: { $regex: searchKeyword, $options: "i" } },
        { result: { $regex: searchKeyword, $options: "i" } },
        { ipAddress: { $regex: searchKeyword, $options: "i" } },
      ];
    }

    const logsData = await AuditLogModel.aggregate([
      { $match: filter },
      { $sort: { createdAt: -1 } },
      {
        $facet: {
          total: [{ $count: "count" }],
          rows: [{ $skip: skipRow }, { $limit: perPage }],
        },
      },
    ]);

    return res.status(200).json({
      status: "success",
      data: logsData,
    });
  } catch (err) {
    return res.status(500).json({ status: "fail", data: err.message });
  }
};

// Dashboard stats
exports.getAdminStatsController = async (req, res) => {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      activeUsers,
      deletedUsers,
      pendingDeletions,
      totalResumes,
      proUsers,
      admins,
      totalAnalyses,
      newUsersLast30Days,
      newAnalysesLast30Days,
    ] = await Promise.all([
      UserModel.countDocuments({ deletedAt: null }),
      UserModel.countDocuments({ deletedAt: { $ne: null } }),
      DeletionRequest.countDocuments({ status: "pending" }),
      resumeModel.countDocuments(),
      UserModel.countDocuments({ "subscription.status": "active" }),
      UserModel.countDocuments({
        role: { $in: ["admin", "superadmin"] },
        deletedAt: null,
      }),
      AnalysisModel.countDocuments(),
      UserModel.countDocuments({
        createdAt: { $gte: thirtyDaysAgo },
        deletedAt: null,
      }),
      AnalysisModel.countDocuments({
        createdAt: { $gte: thirtyDaysAgo },
      }),
    ]);

    return res.status(200).json({
      status: "success",
      data: {
        totalUsers: activeUsers + deletedUsers,
        totalActiveUsers: activeUsers,
        proUsers,
        freeUsers: activeUsers - proUsers,
        admins,
        totalResumes,
        totalAnalyses,
        totalDeletedUsers: deletedUsers,
        pendingDeletionRequests: pendingDeletions,
        newUsersLast30Days,
        newAnalysesLast30Days,
      },
    });
  } catch (err) {
    return res.status(500).json({ status: "fail", data: err.message });
  }
};

exports.getUsersController = async (req, res) => {
  let pageNo = Number(req.query.page);
  if (pageNo < 1) pageNo = 1;
  let perPage = Number(req.query.limit);
  let skipRow = (pageNo - 1) * perPage;

  try {
    const { search, role, status } = req.query;

    const filter = { deletedAt: null };

    // role filter
    if (role != "0" && role != null) filter.role = role;

    // subscription status filter
    if (status != "0" && status != null) filter["subscription.status"] = status;

    // search by email or name
    if (search != "0" && search != null) {
      filter.$or = [
        { keycloakUserId: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { firstName: { $regex: search, $options: "i" } },
        { lastName: { $regex: search, $options: "i" } },
      ];
    }

    const usersData = await UserModel.aggregate([
      { $match: filter },
      { $sort: { createdAt: -1 } },
      {
        $project: {
          keycloakUserId: 1,
          email: 1,
          firstName: 1,
          lastName: 1,
          role: 1,
          "subscription.status": 1,
          createdAt: 1,
        },
      },

      {
        $facet: {
          total: [{ $count: "count" }],
          rows: [{ $skip: skipRow }, { $limit: perPage }],
        },
      },
    ]);

    return res.status(200).json({
      status: "success",
      data: usersData,
    });
  } catch (err) {
    return res.status(500).json({ status: "fail", data: err.message });
  }
};

// -----------------------Admin related list ------------------------------------------
// get all admins
exports.getAdminsController = async (req, res) => {
  try {
    // Superadmin only
    if (req.adminRole !== "superadmin") {
      return res.status(403).json({
        status: "fail",
        data: "Only superadmin can view admin list",
      });
    }

    const admins = await UserModel.find({
      role: { $in: ["admin", "superadmin"] },
    })
      .sort({ createdAt: -1 })
      .select("keycloakUserId email firstName lastName role createdAt")
      .lean();

    // Audit log for viewing admin list
    await AuditLogger.log({
      userId: req.user.userId,
      action: "admin.get.list",
      resource: "Admin",
      resourceId: null,
      result: "success",
      severity: "info",
      source: "admin",
      metadata: { viewedBy: req.user.userId },
      req,
    });

    return res.status(200).json({ status: "success", data: admins });
  } catch (err) {
    return res.status(500).json({ status: "fail", data: err.message });
  }
};

// Make Admin only can superadmin
exports.grantAdminController = async (req, res) => {
  try {
    // Superadmin only
    if (req.adminRole !== "superadmin") {
      return res.status(400).json({
        status: "fail",
        data: "Only superadmin can grant admin access",
      });
    }

    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        status: "fail",
        data: "Email is required",
      });
    }

    // Check if user exists first
    const existingUser = await UserModel.findOne({
      email,
      deletedAt: null,
    }).lean();
    if (!existingUser) {
      return res.status(404).json({ status: "fail", data: "User not found" });
    }

    // Can't change superadmin role
    if (existingUser.role === "superadmin") {
      return res.status(400).json({
        status: "fail",
        data: "Cannot modify superadmin role",
      });
    }

    // Already an admin
    if (existingUser.role === "admin") {
      return res.status(409).json({
        status: "fail",
        data: "User is already an admin",
      });
    }

    const user = await UserModel.findOneAndUpdate(
      { email, deletedAt: null },
      { $set: { role: "admin" } },
      { new: true },
    ).lean();

    // Audit log for granting admin access
    await AuditLogger.adminRoleGranted(
      req.user.userId,
      email,
      existingUser.role,
      "admin",
      req,
    );

    return res.status(200).json({
      status: "success",
      data: `${user.email} is now an admin`,
    });
  } catch (err) {
    return res.status(500).json({ status: "fail", data: err.message });
  }
};

// Remove Admin only can superadmin
exports.revokeAdminController = async (req, res) => {
  try {
    if (req.adminRole !== "superadmin") {
      return res.status(403).json({
        status: "fail",
        data: "Only superadmin can revoke admin access",
      });
    }

    const { keycloakUserId } = req.body;

    // can't remove myself
    if (keycloakUserId === req.user.keycloakUserId) {
      return res.status(400).json({
        status: "fail",
        data: "Cannot revoke your own admin access",
      });
    }

    // check if target user exists and is admin

    const targetUser = await UserModel.findOne({ keycloakUserId })
      .select("role email")
      .lean();

    if (!targetUser) {
      return res.status(404).json({ status: "fail", data: "User not found" });
    }

    // can't remove superadmin
    if (targetUser.role === "superadmin") {
      return res.status(400).json({
        status: "fail",
        data: "Cannot revoke superadmin access",
      });
    }

    // Already a regular user
    if (targetUser.role === "user") {
      return res.status(409).json({
        status: "fail",
        data: "User is not an admin",
      });
    }

    const user = await UserModel.findOneAndUpdate(
      { keycloakUserId: keycloakUserId },
      { $set: { role: "user" } },
      { new: true },
    ).lean();

    if (!user) {
      return res.status(404).json({ status: "fail", data: "User not found" });
    }

    // Log the admin role revocation action
    await AuditLogger.adminRoleRevoked(
      req.user.userId,
      keycloakUserId,
      targetUser.role,
      req,
    );

    return res.status(200).json({
      status: "success",
      message: `${user.email} admin access revoked`,
    });
  } catch (err) {
    return res.status(500).json({ status: "fail", data: err.message });
  }
};
