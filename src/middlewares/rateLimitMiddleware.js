const rateLimit = require("express-rate-limit");

const analysisLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: {
    status: "fail",
    data: "Analysis limit reached. Try again in 1 hour.",
  },
});

module.exports = { analysisLimiter };
