const express = require("express");
require("dotenv").config();
require("dotenv").config({ path: ".env.development" }); // for development env

require("./src/utils/redis"); // Redis connection

const app = new express();
const router = require("./src/routes/api");
const bodyParser = require("body-parser");
const cookieParser = require("cookie-parser");
const { clerkMiddleware } = require("@clerk/express");
// Security Middleware bib Import
const rateLimit = require("express-rate-limit");
const sanitize = require("mongo-sanitize");
const helmet = require("helmet");
const hpp = require("hpp");
const { xss } = require("express-xss-sanitizer");
const cors = require("cors");
// Database Lib Import
const mongoose = require("mongoose");
const {
  stripeWebhookController,
} = require("./src/controllers/stripeController/stripeWebhooksController");
app.set("trust proxy", 1);
// Stripe raw body for webhook ( this must be declared before express.json() )
app.post(
  "/stripe-webhook",
  bodyParser.raw({ type: "application/json" }),
  stripeWebhookController,
);

// Security Middleware Implement
app.use(
  cors({
    origin: ["https://v2.q.lebenslaufkostenlos.de/", process.env.FRONTEND_URL],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        connectSrc: ["'self'", process.env.FRONTEND_URL],
      },
    },
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

// mongoSanitize Middleware
const mongoSanitizeMiddleware = (req, res, next) => {
  req.body = sanitize(req.body || {});
  req.query = sanitize(req.query || {});
  req.params = sanitize(req.params || {});
  next();
};
app.use(mongoSanitizeMiddleware);

app.use(xss());
app.use(hpp());

// Clerk Middleware
app.use(clerkMiddleware());

// request limit
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ limit: "15mb" }));

// Body Parser Implement
app.use(cookieParser());

// Request Rate Limit
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: { status: "fail", data: "Too many requests" },
});
app.use(limiter);

// ******* its for cloud database *******
let URI = process.env.DATABASE_URI;

let OPTION = {
  user: process.env.DATABASE_USER,
  pass: process.env.DATABASE_PASS,
  autoIndex: true,
};

async function connectDB() {
  try {
    await mongoose.connect(URI, OPTION);
    console.log("✅ Database Connection Success");

    // Workers load after DB connection is ready
    require("./src/workers/resumeAnalysisWorker");
    require("./src/workers/resumeReAnalysisWorker");
  } catch (e) {
    console.error("❌ Database Connection Error:", e);
  }
}

// Only connect to the database if not in test environment
if (process.env.NODE_ENV !== "test") {
  connectDB();
}

// Routing Implement
app.use("/api/", router);
// app.use("/", router);

app.all("/*splat", (req, res) => {
  res.status(404).json({
    message: `The URL ${req.originalUrl} doesn't exist`,
  });
});

module.exports = app;
