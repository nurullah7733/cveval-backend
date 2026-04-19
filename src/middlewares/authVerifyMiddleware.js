const jwt = require("jsonwebtoken");
const jwksClient = require("jwks-rsa");
const UserModel = require("../models/userModel");

const KEYCLOAK_JWKS_URI = process.env.KEYCLOAK_JWKS_URI;

const client = jwksClient({
  jwksUri: KEYCLOAK_JWKS_URI,
  cache: true,
  cacheMaxAge: 600000, // 10 minutes
});

function getSigningKey(header) {
  return new Promise((resolve, reject) => {
    client.getSigningKey(header.kid, (err, key) => {
      if (err) return reject(err);
      resolve(key.getPublicKey());
    });
  });
}

function verifyToken(token) {
  return new Promise((resolve, reject) => {
    jwt.verify(
      token,
      (header, callback) => {
        getSigningKey(header)
          .then((key) => callback(null, key))
          .catch((err) => callback(err));
      },
      { algorithms: ["RS256"] },
      (err, decoded) => {
        if (err) return reject(err);
        resolve(decoded);
      },
    );
  });
}

const verifyAuthMiddleware = () => {
  return async (req, res, next) => {
    try {
      // Bypass auth for testing
      if (process.env.BYPASS_AUTH === "true") {
        req.user = {
          userId: "test_user_123",
          keycloakUserId: "test_user_123",
          email: "nurullah7733@gmail.com",
          name: "Test User",
          _id: null,
          subscription: null,
          isPro: true,
          userTier: "pro",
          role: "admin",
        };
        return next();
      }

      // Extract Bearer token
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ status: "unauthorized" });
      }

      const token = authHeader.split(" ")[1];

      // Verify JWT with Keycloak JWKS
      const decoded = await verifyToken(token);

      const keycloakUserId = decoded.uuid || decoded.sub;
      const email = decoded.email || null;

      if (!keycloakUserId) {
        return res.status(401).json({ status: "unauthorized" });
      }

      // Fetch user from MongoDB
      const dbUser = await UserModel.findOne({ keycloakUserId });

      if (!dbUser) {
        return res.status(401).json({
          status: "unauthorized",
          data: "User not found. Please login first.",
        });
      }

      // Calculate isPro status
      const now = new Date();
      const isPro =
        ["active", "trialing", "complete"].includes(
          dbUser?.subscription?.status,
        ) && new Date(dbUser?.subscription?.currentPeriodEnd) > now;

      req.user = {
        userId: keycloakUserId,
        email,
        name:
          decoded.name ||
          [decoded.given_name, decoded.family_name].filter(Boolean).join(" ") ||
          null,
        _id: dbUser._id,
        subscription: dbUser.subscription || null,
        isPro: isPro,
        keycloakUserId: dbUser.keycloakUserId,
        userTier: isPro ? "pro" : "free",
      };

      return next();
    } catch (err) {
      console.log("Auth middleware error:", err.message);

      if (err.name === "TokenExpiredError") {
        return res.status(401).json({
          status: "unauthorized",
          code: "TOKEN_EXPIRED",
          data: "Access token has expired. Use refresh token to get a new one.",
        });
      }

      return res.status(401).json({
        status: "unauthorized",
        code: "INVALID_TOKEN",
        data: "Invalid or missing authentication token.",
      });
    }
  };
};

module.exports = verifyAuthMiddleware;
