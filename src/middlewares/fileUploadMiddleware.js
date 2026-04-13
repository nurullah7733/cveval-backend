const path = require("path");
const os = require("os");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");

// persistent tmp dir inside project (OS temp can auto-clean)
const TMP_DIR = path.join(__dirname, "../../uploads/tmp");

// simple filename slug
function safeBase(name) {
  return (
    name
      .toLowerCase()
      .replace(/\.[^/.]+$/, "") // drop ext
      .replace(/[^a-z0-9_]+/g, "_")
      .slice(0, 50) || "file"
  );
}

const storage = multer.diskStorage({
  destination: function (_req, _file, cb) {
    // ensure tmp dir exists (it should, but just in case)
    try {
      fs.mkdirSync(TMP_DIR, { recursive: true });
    } catch {}
    cb(null, TMP_DIR);
  },
  filename: function (_req, file, cb) {
    const ext = path.extname(file.originalname) || ".bin";
    const name = safeBase(file.originalname);
    const rand = crypto.randomBytes(4).toString("hex");
    cb(null, `${name}-${Date.now()}-${rand}${ext}`);
  },
});

const multerFilter = (req, file, cb) => {
  const allowedMimes = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // DOCX
    "text/plain", // TXT
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "image/bmp",
    "image/tiff",
  ];
  const allowedExts = /\.(pdf|docx|txt|png|jpe?g|webp|gif|bmp|tiff?)$/i;

  const okMime = allowedMimes.includes(file.mimetype);
  const okExt = allowedExts.test(file.originalname || "");
  if (okMime && okExt) return cb(null, true);
  cb(
    new Error("Unsupported file format: PDF, DOCX, TXT, and images (PNG, JPG, WEBP) allowed"),
    false
  );
};

exports.uploadFiles = multer({
  storage,
  fileFilter: multerFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});
