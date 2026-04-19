// src/workers/resumeReAnalysisWorker.js
const { Worker } = require("bullmq");
const { redis, safeDel } = require("../utils/redis");
const mongoose = require("mongoose");

const { chatGenerate } = require("../LLM/llm");
const { ReAnalysisBuildMessages } = require("../LLM/reAnalysisPrompt");
const { MaterializePromptBuildMessages } = require("../LLM/materializePrompt");
const safeJson = require("../utils/safeJson");
const { analysisZ } = require("../zod/analysisSchema");
const analysisModel = require("../models/analysisModel");
const resumeModel = require("../models/resumeModel");
const { generateComparison } = require("../utils/resumeAnalysisComparison");
const UserModel = require("../models/userModel");
const {
  sendReAnalysisCompleteEmail,
  sendAnalysisFailedEmail,
} = require("../utils/emailService");
const AuditLogger = require("../utils/auditLogger");
const { calculateOverallScore } = require("../LLM/llmUtilsFn/calculateScores");
const { modelMeta } = require("../LLM/llmUtilsFn/modelMeta");

const reAnalysisWorker = new Worker(
  "resume-reanalysis",
  async (job) => {
    const {
      userId,
      analysisId,
      previousAnalysis,
      resumeRawClnText,
      prevImprovementsJsonString,
      jdText,
      region,
      industry,
      actor,
      persona,
      desiredSalary,
      llmName,
    } = job.data;

    const session = await mongoose.startSession();
    let transactionStarted = false;

    try {
      // Step 1: Materialize
      await job.updateProgress({
        percent: 10,
        message: "Starting re-analysis...",
      });

      const materializedMessages = MaterializePromptBuildMessages(
        resumeRawClnText,
        prevImprovementsJsonString,
      );

      await job.updateProgress({
        percent: 20,
        message: "Preparing CV improvements...",
      });

      const { provider: materializedProvider, text: materializedText } =
        await chatGenerate({
          messages: materializedMessages,
          use: "mistral", // don't use any LLM without mistral (becouse openai missing data here don't materiallized full data)
          useStructuredOutput: true,
        });

      await job.updateProgress({
        percent: 40,
        message: "Applying improvements to CV...",
      });

      const materializedTextCleanJson = safeJson(materializedText);
      const updatedMessyTextToMaterializeText =
        materializedTextCleanJson?.updatedMessyTextToMaterializeText;

      // Step 2: New ReAnalysis LLM call
      const messages = ReAnalysisBuildMessages(
        updatedMessyTextToMaterializeText,
        jdText,
        region,
        industry,
        actor,
        persona,
        desiredSalary,
        prevImprovementsJsonString,
      );

      await job.updateProgress({
        percent: 50,
        message: "Re-analyzing...",
      });

      const { provider: reAnalysisProvider, text: reAnalysisText } =
        await chatGenerate({
          messages,
          use: llmName || process.env.PROVIDER || "mistral",
          useStructuredOutput: true,
        });

      await job.updateProgress({
        percent: 80,
        message: "Processing AI response...",
      });

      const cleanJson = safeJson(reAnalysisText);
      const parsed = analysisZ.parse(cleanJson);

      // Calculate overall score
      calculateOverallScore(parsed);
      modelMeta(parsed, reAnalysisProvider, llmName);

      // Step 3: Transaction
      await job.updateProgress({
        percent: 90,
        message: "Saving results...",
      });

      session.startTransaction();
      transactionStarted = true;

      // Previous analysis isLatest = false
      await analysisModel.updateOne(
        { _id: previousAnalysis._id },
        { isLatest: false },
        { session },
      );

      // New version number
      const latestAnalysis = await analysisModel
        .findOne({ resumeId: previousAnalysis.resumeId })
        .sort({ version: -1 })
        .select("version")
        .session(session)
        .lean();

      const newVersion = latestAnalysis.version + 1;
      parsed.filename = previousAnalysis.filename;
      parsed.version = newVersion;
      parsed.previousAnalysisId = previousAnalysis._id;
      parsed.resumeId = previousAnalysis.resumeId;
      parsed.isLatest = true;
      parsed.provider = reAnalysisProvider;

      const [saveAnalysisToDBResult] = await analysisModel.create([parsed], {
        session,
      });

      // Version cleanup — Keep only last 3
      const allVersions = await analysisModel
        .find({ resumeId: previousAnalysis.resumeId })
        .sort({ version: -1 })
        .session(session);

      let idsToDelete = [];
      if (allVersions.length > 3) {
        const versionsToDelete = allVersions.slice(3);
        idsToDelete = versionsToDelete.map((v) => v._id);
        await analysisModel.deleteMany(
          { _id: { $in: idsToDelete } },
          { session },
        );
      }

      // Resume update
      const recentAnalysisIds = allVersions
        .slice(0, 3)
        .map((v) => v._id)
        .filter((id) => !idsToDelete.some((delId) => delId.equals(id)));

      await resumeModel.findByIdAndUpdate(
        previousAnalysis.resumeData._id,
        {
          latestAnalysisId: saveAnalysisToDBResult._id,
          analysisHistory: recentAnalysisIds,
          provider: reAnalysisProvider,
          "target.actor": parsed?.actor,
          "target.region": parsed?.region,
          "target.lastJdText": parsed?.jdText,
          "target.industry": parsed?.industry,
          "target.persona": parsed?.persona,
          "target.lastDesiredSalary": parsed?.desiredSalary,
        },
        { session },
      );

      await session.commitTransaction();
      transactionStarted = false;

      // Comparison generate
      const comparisonData = generateComparison(previousAnalysis, parsed);

      await job.updateProgress({
        percent: 100,
        message: "Re-analysis complete!",
      });

      // Cache invalidate
      await safeDel(`analysis*:${userId}:*`);

      // Audit log - Re-analysis completed
      await AuditLogger.resumeReAnalysisCompleted(
        userId,
        saveAnalysisToDBResult._id,
        {
          version: newVersion,
          previousVersion: previousAnalysis.version,
          provider: reAnalysisProvider,
          processingTime: Date.now() - job.processedOn,
        },
      );

      // Send Analysis Complete Email
      const user = await UserModel.findOne({ keycloakUserId: userId })
        .select("email firstName")
        .lean();

      await sendReAnalysisCompleteEmail(
        user?.email,
        user?.firstName || "Hi there",
        previousAnalysis?.scores?.overall,
        parsed,
      );

      return {
        resumeId: previousAnalysis.resumeData._id,
        analysisId: saveAnalysisToDBResult._id,
        version: newVersion,
        previousVersion: previousAnalysis.version,
        provider: reAnalysisProvider,
        analysisResult: parsed,
        comparison: comparisonData,
        meta: {
          chars: resumeRawClnText.length,
          deletedVersions: idsToDelete.length,
        },
      };
    } catch (err) {
      if (transactionStarted) await session.abortTransaction();
      console.error("❌ Reanalysis error details:", {
        message: err.message,
        stack: err.stack,
        name: err.name,
      });
      throw err;
    } finally {
      session.endSession();
    }
  },
  {
    connection: redis,
    concurrency: 5,
  },
);

// Event Handlers
reAnalysisWorker.on("completed", (job) => {
  console.log(`ReAnalysis Job ${job.id} completed`);
});

reAnalysisWorker.on("failed", async (job, err) => {
  console.error(`❌ Reanalysis Job ${job.id} failed:`, err.message);
  //Failed email
  try {
    const { userId, fileInfo } = job.data;

    // Audit log add  failure
    await AuditLogger.log({
      userId,
      action: "resume.reanalysis.failed",
      resource: "Analysis",
      resourceId: null,
      result: "failure",
      severity: "warning",
      source: "worker",
      metadata: { error: err.message },
    });

    const user = await UserModel.findOne({ keycloakUserId: userId })
      .select("email firstName")
      .lean();

    await sendAnalysisFailedEmail(
      user?.email,
      user?.firstName,
      fileInfo?.originalname,
    );
  } catch {
    // silent fail
  }
});

reAnalysisWorker.on("stalled", (jobId) => {
  console.warn(`⚠️ ReAnalysis Job ${jobId} stalled`);
});

process.on("SIGTERM", async () => {
  await reAnalysisWorker.close();
  process.exit(0);
});

module.exports = reAnalysisWorker;
