const UserModel = require("../models/userModel");

const adminMiddleware = () => async (req, res, next) => {
  try {
    if (process.env.BYPASS_AUTH === "true") {
      req.user = {
        userId: "test_user_123",
        clerkUserId: "test_user_123",
        email: "nurullah7733@gmail.com",
        name: "Test User",
        _id: null,
        subscription: null,
        isPro: true,
        userTier: "pro",
        role: "superadmin",
      };
      req.adminRole = "superadmin";
      return next();
    }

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

    // role in req
    req.adminRole = user.role;
    next();
  } catch (err) {
    return res.status(500).json({ status: "fail", data: err.message });
  }
};

module.exports = adminMiddleware;
