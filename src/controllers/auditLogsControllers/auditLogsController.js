const AuditLogModel = require("../../models/auditLogModel");

exports.auditLogsController = async (req, res) => {
  try {
    const userId = req?.user?.userId;
    const logs = await AuditLogModel.find({ userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return res.json({ status: "success", data: logs });
  } catch (e) {
    return res.status(400).json({ status: "fail", data: e.message });
  }
};
