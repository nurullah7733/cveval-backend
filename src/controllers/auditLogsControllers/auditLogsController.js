const AuditLogModel = require("../../models/auditLogModel");

exports.auditLogsController = async (req, res) => {
  try {
    const userId = req?.user?.userId;
    let pageNo = Number(req.query.page) || 1;
    if (pageNo < 1) pageNo = 1;
    let perPage = Number(req.query.limit) || 20;
    let searchKeyword = req.query.search;
    let skipRow = (pageNo - 1) * perPage;

    const filter = { userId };

    if (searchKeyword && searchKeyword !== "0") {
      filter.$or = [
        { action: { $regex: searchKeyword, $options: "i" } },
        { resource: { $regex: searchKeyword, $options: "i" } },
        { result: { $regex: searchKeyword, $options: "i" } },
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

    return res.json({ status: "success", data: logsData });
  } catch (e) {
    return res.status(400).json({ status: "fail", data: e.message });
  }
};
