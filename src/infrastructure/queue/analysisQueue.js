const { Queue } = require("bullmq");
const { redis } = require("../../utils/redis");

const analysisQueue = new Queue("resume-analysis", {
  connection: redis,
  defaultJobOptions: {
    attempts: 3, // 3 time retry
    backoff: {
      type: "exponential",
      delay: 2000,
    },
    removeOnComplete: { age: 3600 }, // completed jobs auto cleanup
    removeOnFail: {
      age: 24 * 3600, // failed job 24 hour
    },
    timeout: 30 * 60 * 1000, // 30 min timeout
  },
});

module.exports = analysisQueue;
