const mongoose = require("mongoose");

var userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
    },
    lastName: {
      type: String,
      trim: true,
    },
    name: {
      type: String,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    role: {
      type: String,
      enum: ["user", "admin", "superadmin"],
      default: "user",
      index: true,
    },
    keycloakUserId: { type: String, index: true, unique: true, sparse: true },
    imageUrl: { type: String },
    provider: {
      type: String,
    },

    stripeCustomerId: {
      type: String,
      unique: true,
      sparse: true,
    },
    subscription: {
      subscriptionId: String, // 'sub_xxx'
      status: String, // 'active' | "complete" | 'canceled' | 'past_due'
      priceId: String, // 'price_xxx'
      currentPeriodStart: Date,
      currentPeriodEnd: Date,
      plan: String,
    },

    // GDPR compliance fields
    deletedAt: {
      type: Date,
      default: null,
    },

    anonymizedAt: {
      type: Date,
      default: null,
    },

    gdprConsent: {
      givenAt: { type: Date, default: null },
      ipAddress: { type: String, default: null },
      version: { type: String, default: null },
    },
  },

  { versionKey: false, timestamps: true },
);

userSchema.index({ keycloakUserId: 1 });
userSchema.index({ email: 1 });
userSchema.index({ "subscription.status": 1 });
userSchema.index({ createdAt: -1 });
userSchema.index({ stripeCustomerId: 1 });

const UserModel = mongoose.model("users", userSchema);
module.exports = UserModel;
