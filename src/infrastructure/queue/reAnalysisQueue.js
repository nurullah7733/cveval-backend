const { Queue } = require("bullmq");
const { redis } = require("../../utils/redis");

const reAnalysisQueue = new Queue("resume-reanalysis", {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
    removeOnComplete: { age: 3600 },
    removeOnFail: { age: 24 * 3600 },
    timeout: 30 * 60 * 1000,
  },
});

module.exports = reAnalysisQueue;
