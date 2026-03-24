const UserModel = require("../models/userModel");
const { getAuth, clerkClient } = require("@clerk/express");

const verifyAuthMiddleware = () => {
  return async (req, res, next) => {
    try {
      // Bypass auth for testing if BYPASS_AUTH env variable is set to "true"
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
          role: "admin", // add role as admin for testing
        };
        return next();
      }

      const { userId } = getAuth(req);
      if (!userId) {
        return res.status(401).json({ status: "unauthorized" });
      }

      const user = await clerkClient.users.getUser(userId);

      const primaryEmailId = user.primaryEmailAddressId;
      const emailObj =
        user.emailAddresses?.find((e) => e.id === primaryEmailId) ||
        user.emailAddresses?.[0];
      const email = emailObj?.emailAddress || null;

      // Fetch user from your database
      const dbUser = await UserModel.findOne({ clerkUserId: userId });

      if (email) req.headers.email = email;
      req.headers.userId = userId;

      // Calculate isPro status
      const now = new Date();
      const isPro =
        ["active", "trialing", "complete"].includes(
          dbUser?.subscription?.status,
        ) && new Date(dbUser?.subscription?.currentPeriodEnd) > now;

      req.user = {
        userId: userId,
        email,
        name: [user.firstName, user.lastName].filter(Boolean).join(" ") || null,
        _id: dbUser?._id,
        subscription: dbUser?.subscription || null,
        isPro: isPro,
        clerkUserId: dbUser?.clerkUserId,
        userTier: isPro ? "pro" : "free",
      };

      return next();
    } catch (err) {
      console.log(err);
      return res.status(401).json({ status: "unauthorized" });
    }
  };
};

module.exports = verifyAuthMiddleware;
