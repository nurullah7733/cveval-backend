const Redis = require("ioredis");

const redis = new Redis(process.env.REDIS_URL, {
  maxRetriesPerRequest: null, // BullMQ required
  tls: {
    rejectUnauthorized: false, // Upstash required
  },
});

redis.on("connect", () => console.log("✅ Redis connected"));
redis.on("error", (err) => console.error("❌ Redis error:", err));

//  Safe cache get — if Redis down -> null return
const safeGet = async (key) => {
  try {
    const cached = await redis.get(key);
    return cached ? JSON.parse(cached) : null;
  } catch {
    return null; // Redis down → DB serve
  }
};

// Safe cache set — Redis down to silent fail
const safeSet = async (key, value, ttl) => {
  try {
    await redis.setex(key, ttl, JSON.stringify(value));
  } catch {
    // silent fail — app continue to work without caching
  }
};

// Safe cache delete — Redis down to silent fail
const safeDel = async (pattern) => {
  try {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) await redis.del(...keys);
  } catch {
    // silent fail
  }
};

module.exports = { redis, safeGet, safeSet, safeDel };
