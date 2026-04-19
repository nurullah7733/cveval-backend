const mongoose = require("mongoose");

const deletionRequestSchema = new mongoose.Schema(
  {
    keycloakUserId: {
      type: String,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["pending", "completed", "expired"],
      default: "pending",
    },
    confirmationCode: {
      type: String,
      required: true,
    },
    shortCode: {
      type: String,
      required: true,
    },
    requestedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { versionKey: false, timestamps: false },
);

// Expired requests auto delete — 30 days পরে
deletionRequestSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 30 * 24 * 60 * 60 },
);

module.exports = mongoose.model("deletionrequests", deletionRequestSchema);
