const UserModel = require("../models/userModel");

const adminMiddleware = () => async (req, res, next) => {
  try {
    const userId = req?.user?.userId;

    const user = await UserModel.findOne({ clerkUserId: userId })
      .select("role")
      .lean();

    if (!user || !["admin", "superadmin"].includes(user.role)) {
      return res.status(403).json({
        status: "fail",
        data: "Admin access required",
      });
    }

    // role টা req এ রাখুন — controller এ কাজে লাগবে
    req.adminRole = user.role;
    next();
  } catch (err) {
    return res.status(500).json({ status: "fail", data: err.message });
  }
};

module.exports = adminMiddleware;
