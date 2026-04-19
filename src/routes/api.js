const {
  auditLogsController,
} = require("../controllers/auditLogsControllers/auditLogsController");
const {
  exportResumePdfController,
} = require("../controllers/exportPdfControllers/exportPdfControllers");
const {
  gdprDataExportController,
  gdprDeletionRequestController,
  gdprDeletionConfirmController,
} = require("../controllers/gdprControllers/gdprController");
const {
  getJobStatusController,
  getReAnalysisJobStatusController,
} = require("../controllers/jobStatusControllers/jobStatusController");
const {
  resumeAnalysisController,
  resumeReAnalysisController,
  getAllResumesController,
  getDetailsAResumesController,
  deleteAResumesController,
  getAnalysisHistoryController,
  getDetailedComparisonController,
  getAnalysisVersionController,
} = require("../controllers/resumeController/resumeAnalysisController");
const {
  createCheckoutSessionController,
  createBillingPortalSessionController,
} = require("../controllers/stripeController/stripeController");

const {
  keycloakLoginController,
  keycloakRefreshTokenController,
  keycloakLogoutController,
  meUserController,
} = require("../controllers/authController/authController");
const verifyAuthMiddleware = require("../middlewares/authVerifyMiddleware");
const adminMiddleware = require("../middlewares/adminMiddleware");
const {
  checkUserTierAndFilterData,
} = require("../middlewares/checkUserTierAndFilterDataMiddleware");
const { uploadFiles } = require("../middlewares/fileUploadMiddleware");
const { sendAnalysisCompleteEmail } = require("../utils/emailService");
const {
  getDeletedUsersController,
  getGdprDeletionRequestsController,
  getAuditLogsController,
  getAdminStatsController,
  getUsersController,
  getAdminsController,
  grantAdminController,
  revokeAdminController,
} = require("../controllers/adminControllers/adminController");
const { analysisLimiter } = require("../middlewares/rateLimitMiddleware");

const router = require("express").Router();

// Health
router.get("/health", (_req, res) => res.json({ ok: true }));

// Keycloak Auth
router.post("/auth/login", keycloakLoginController);
router.post("/auth/refresh", keycloakRefreshTokenController);
router.post("/auth/logout", keycloakLogoutController);

// User route
router.get("/me", verifyAuthMiddleware(), meUserController);

//  resume analysis route
router.post(
  "/resume-analysis",
  verifyAuthMiddleware(),
  analysisLimiter,
  uploadFiles.single("file"),
  resumeAnalysisController,
);

// job status route
router.get(
  "/jobs/analysis/:jobId",
  verifyAuthMiddleware(),
  checkUserTierAndFilterData(),
  getJobStatusController,
);
// ReAnalysis job status
router.get(
  "/jobs/reanalysis/:jobId",
  verifyAuthMiddleware(),
  getReAnalysisJobStatusController,
);

// resume re-analysis route
router.post(
  "/resume-reanalysis",
  verifyAuthMiddleware(),
  analysisLimiter,
  checkUserTierAndFilterData(),
  resumeReAnalysisController,
);

router.get(
  "/resume-history/:resumeId",
  verifyAuthMiddleware(),
  // checkUserTierAndFilterData(), its not need its just simple data.
  getAnalysisHistoryController,
);
router.get(
  "/compare/:resumeId/:compareWith",
  verifyAuthMiddleware(),
  // checkUserTierAndFilterData(), its not needed becouse (structure different and its hidden button for free user in frontend)
  getDetailedComparisonController,
);

// get analysis version by analysisId
router.get(
  "/get-analysis/:analysisId",
  verifyAuthMiddleware(),
  checkUserTierAndFilterData(),
  getAnalysisVersionController,
);

// resume list route
router.get(
  "/all-resumes/:pageNo/:perPage/:searchKeyword",
  verifyAuthMiddleware(),
  getAllResumesController,
);

// resume details by id route
router.get(
  "/get-resume-details-by-id/:id",
  verifyAuthMiddleware(),
  checkUserTierAndFilterData(),
  getDetailsAResumesController,
);

// resume delete by id route
router.delete(
  "/delete-resume-by-id/:id",
  verifyAuthMiddleware(),
  deleteAResumesController,
);

// resume details by id route
router.get(
  "/export-pdf/:analysisId",
  verifyAuthMiddleware(),
  checkUserTierAndFilterData(),
  exportResumePdfController,
);

// Stripe create checkout session
router.post(
  "/stripe-create-checkout-session",
  verifyAuthMiddleware(),
  createCheckoutSessionController,
);

// Stripe create billing portal session
router.post(
  "/stripe-create-billing-portal-session",
  verifyAuthMiddleware(),
  createBillingPortalSessionController,
);

// Stripe webhook move to app.js
//

// Audit logs route
router.get("/my-activity", verifyAuthMiddleware(), auditLogsController);

// ---------------------- GDPR routes -------------------------------------------
// Data Export
router.get("/data-export", verifyAuthMiddleware(), gdprDataExportController);

// Deletion Request
router.post(
  "/data-delete/request",
  verifyAuthMiddleware(),
  gdprDeletionRequestController,
);

// Confirm Deletion
router.post(
  "/data-delete/confirm",
  verifyAuthMiddleware(),
  gdprDeletionConfirmController,
);

// ----------------------- Admin routes -------------------------------------------

router.get(
  "/admin/deleted-users",
  verifyAuthMiddleware(),
  adminMiddleware(),
  getDeletedUsersController,
);
router.get(
  "/admin/gdpr-deletion-requests",
  verifyAuthMiddleware(),
  adminMiddleware(),
  getGdprDeletionRequestsController,
);
router.get(
  "/admin/audit-logs",
  verifyAuthMiddleware(),
  adminMiddleware(),
  getAuditLogsController,
);
router.get(
  "/admin/stats",
  verifyAuthMiddleware(),
  adminMiddleware(),
  getAdminStatsController,
);
router.get(
  "/admin/users",
  verifyAuthMiddleware(),
  adminMiddleware(),
  getUsersController,
);

router.get(
  "/admin/admins",
  verifyAuthMiddleware(),
  adminMiddleware(),
  getAdminsController,
);

router.post(
  "/admin/create-admin",
  verifyAuthMiddleware(),
  adminMiddleware(),
  grantAdminController,
);

router.post(
  "/admin/remove-admin",
  verifyAuthMiddleware(),
  adminMiddleware(),
  revokeAdminController,
);

module.exports = router;
