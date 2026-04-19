const userModel = require("../../models/userModel");
const AuditLogger = require("../../utils/auditLogger");
const { safeGet, safeSet } = require("../../utils/redis");

const DIEPA_API_BASE_URL = process.env.DIEPA_API_BASE_URL;
const KEYCLOAK_REALM = process.env.KEYCLOAK_REALM;
const KEYCLOAK_TOKEN_URL =
  process.env.KEYCLOAK_TOKEN_URL ||
  "https://auth.dev.diepa.v8x.de/realms/diepa-job-seeker/protocol/openid-connect/token";
const KEYCLOAK_CLIENT_ID =
  process.env.KEYCLOAK_CLIENT_ID || "diepa-job-seeker-spa";
const KEYCLOAK_LOGOUT_URL =
  process.env.KEYCLOAK_LOGOUT_URL ||
  "https://auth.dev.diepa.v8x.de/realms/diepa-job-seeker/protocol/openid-connect/logout";

/**
 * Decode JWT payload without verification.
 * Verification is not needed here because DIEPA API already validated the credentials.
 * (Token verification will be done in authVerifyMiddleware for protected routes)
 */
function decodeJwtPayload(token) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid JWT format");
  const payload = Buffer.from(parts[1], "base64url").toString("utf8");
  return JSON.parse(payload);
}

exports.keycloakLoginController = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        status: "fail",
        data: "Username and password are required",
      });
    }

    // 1. Get token from DIEPA API
    const response = await fetch(
      `${DIEPA_API_BASE_URL}/api/auth/login/${KEYCLOAK_REALM}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      },
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        status: "fail",
        data: data.detail || "Authentication failed",
      });
    }

    // 2. Decode JWT to extract user info
    const tokenPayload = decodeJwtPayload(data.access_token);

    const keycloakUserId = tokenPayload.uuid || tokenPayload.sub;
    const email = tokenPayload.email || null;
    const firstName = tokenPayload.given_name || null;
    const lastName = tokenPayload.family_name || null;
    const name =
      tokenPayload.name ||
      [firstName, lastName].filter(Boolean).join(" ") ||
      tokenPayload.preferred_username ||
      null;

    // 3. Upsert user in MongoDB (first login = auto signup)
    const doc = await userModel.findOneAndUpdate(
      { keycloakUserId },
      {
        $set: {
          keycloakUserId,
          email,
          firstName,
          lastName,
          name,
          provider: "keycloak",
        },
        $setOnInsert: {
          role: "user",
          createdAt: new Date(),
        },
      },
      { new: true, upsert: true },
    );

    // 4. Audit log
    await AuditLogger.log({
      userId: keycloakUserId,
      action: "user.login",
      resource: "User",
      resourceId: doc._id.toString(),
      result: "success",
      metadata: { email, provider: "keycloak" },
      req,
    });

    return res.status(200).json({
      status: "success",
      data: {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        token_type: data.token_type,
        expires_in: data.expires_in,
        refresh_expires_in: data.refresh_expires_in,
        user: {
          _id: doc._id,
          email: doc.email,
          name: doc.name,
          firstName: doc.firstName,
          lastName: doc.lastName,
          role: doc.role,
          subscription: doc.subscription,
        },
      },
    });
  } catch (error) {
    console.error("Keycloak login error:", error);
    return res.status(500).json({
      status: "error",
      data: "Internal server error during authentication",
    });
  }
};

exports.keycloakRefreshTokenController = async (req, res) => {
  try {
    const { refresh_token } = req.body;

    if (!refresh_token) {
      return res.status(400).json({
        status: "fail",
        data: "refresh_token is required",
      });
    }

    // Call Keycloak token endpoint directly with refresh_token grant
    const response = await fetch(KEYCLOAK_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        client_id: KEYCLOAK_CLIENT_ID,
        refresh_token,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        status: "fail",
        data: data.error_description || "Token refresh failed",
      });
    }

    return res.status(200).json({
      status: "success",
      data: {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        token_type: data.token_type,
        expires_in: data.expires_in,
        refresh_expires_in: data.refresh_expires_in,
      },
    });
  } catch (error) {
    console.error("Token refresh error:", error);
    return res.status(500).json({
      status: "error",
      data: "Internal server error during token refresh",
    });
  }
};

exports.keycloakLogoutController = async (req, res) => {
  try {
    const { refresh_token } = req.body;

    if (!refresh_token) {
      return res.status(400).json({
        status: "fail",
        data: "refresh_token is required",
      });
    }

    // Invalidate session in Keycloak
    const response = await fetch(KEYCLOAK_LOGOUT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: KEYCLOAK_CLIENT_ID,
        refresh_token,
      }),
    });

    // Keycloak returns 204 on successful logout
    if (response.status === 204 || response.ok) {
      return res.status(200).json({
        status: "success",
        data: "Logged out successfully",
      });
    }

    const data = await response.json().catch(() => ({}));
    return res.status(response.status).json({
      status: "fail",
      data: data.error_description || "Logout failed",
    });
  } catch (error) {
    console.error("Keycloak logout error:", error);
    return res.status(500).json({
      status: "error",
      data: "Internal server error during logout",
    });
  }
};

exports.meUserController = async (req, res) => {
  const userId = req?.user?.userId;
  if (!userId) return res.status(401).json({ status: "unauthorized" });

  const cacheKey = `user:me:${userId}`;

  try {
    const cached = await safeGet(cacheKey);
    if (cached) return res.status(200).json(cached);

    const userData = await userModel.find({ keycloakUserId: userId }).lean();

    const result = { status: "success", data: userData };

    await safeSet(cacheKey, JSON.stringify(result), 300);

    return res.status(200).json(result);
  } catch (e) {
    return res.status(400).json({ status: "fail", data: e });
  }
};
