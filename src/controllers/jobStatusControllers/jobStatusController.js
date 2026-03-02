const analysisQueue = require("../../infrastructure/queue/analysisQueue");
const reAnalysisQueue = require("../../infrastructure/queue/reAnalysisQueue");

// Analysis job status
exports.getJobStatusController = async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = await analysisQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({ status: "fail", data: "Job not found" });
    }

    const state = await job.getState();
    const progress = job.progress;
    const waitingCount = await analysisQueue.getWaitingCount();

    return res.json({
      status: "success",
      data: {
        jobId,
        state,
        percent: progress?.percent || 0,
        message: progress?.message || "Waiting in queue...",
        result: state === "completed" ? job.returnvalue : null,
        error: state === "failed" ? job.failedReason : null,
        estimatedWait:
          state === "waiting" ? `${waitingCount} jobs ahead` : null,
      },
    });
  } catch (e) {
    console.error(e);
    return res.status(400).json({ status: "fail", data: e.message });
  }
};

// ReAnalysis job status
exports.getReAnalysisJobStatusController = async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = await reAnalysisQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({ status: "fail", data: "Job not found" });
    }

    const state = await job.getState();
    const progress = job.progress;
    const waitingCount = await reAnalysisQueue.getWaitingCount();

    return res.json({
      status: "success",
      data: {
        jobId,
        state,
        percent: progress?.percent || 0,
        message: progress?.message || "Waiting in queue...",
        result: state === "completed" ? job.returnvalue : null,
        error: state === "failed" ? job.failedReason : null,
        estimatedWait:
          state === "waiting" ? `${waitingCount} jobs ahead` : null,
      },
    });
  } catch (e) {
    console.error(e);
    return res.status(400).json({ status: "fail", data: e.message });
  }
};
