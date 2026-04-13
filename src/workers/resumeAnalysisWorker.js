const { Worker } = require("bullmq");
const { redis, safeDel } = require("../utils/redis");
const fs = require("fs");
const mongoose = require("mongoose");

const { chatGenerate } = require("../LLM/llm");
const { buildMessages } = require("../LLM/analysisPrompt");
const safeJson = require("../utils/safeJson");
const { analysisZ } = require("../zod/analysisSchema");
const analysisModel = require("../models/analysisModel");
const resumeModel = require("../models/resumeModel");
const cleanPdfRawText = require("../utils/cleanPdfRawText");
const { uploadFileToS3, s3 } = require("../utils/s3");
const { buildObjectKey } = require("../utils/buildObjectKeyForPdfName");
const UserModel = require("../models/userModel");
const {
  sendAnalysisCompleteEmail,
  sendAnalysisFailedEmail,
} = require("../utils/emailService");
const AuditLogger = require("../utils/auditLogger");
const { calculateOverallScore } = require("../LLM/llmUtilsFn/calculateScores");
const { modelMeta } = require("../LLM/llmUtilsFn/modelMeta");

const worker = new Worker(
  "resume-analysis",
  async (job) => {
    let {
      tmpPath,
      rawText,
      userId,
      fileInfo,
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
    let s3UploadDone = false;

    try {
      await job.updateProgress({
        percent: 10,
        message: "Starting analysis...",
      });

      const clnText = rawText ? cleanPdfRawText(rawText) : "";

      await job.updateProgress({
        percent: 20,
        message: "Extracting text from CV...",
      });

      // S3 upload: retry URL reuse
      let uploadResult;
      const cachedUrl = job.data._cachedFileUrl; // job.data save URL

      if (cachedUrl) {
        uploadResult = { Location: cachedUrl };
        s3UploadDone = true;
      } else {
        try {
          await fs.promises.access(tmpPath);
        } catch (accessErr) {
          throw new Error(
            `Temp file not accessible: ${tmpPath} (${accessErr.code || accessErr.message})`,
          );
        }

        uploadResult = await uploadFileToS3(
          s3,
          tmpPath,
          process.env.HETZNER_S3_BUCKET,
          buildObjectKey({ userId, fileOriginalName: fileInfo.originalname }),
          fileInfo.mimetype,
          userId,
          fileInfo.originalname,
        );

        // URL job.data save  retry
        await job.updateData({
          ...job.data,
          _cachedFileUrl: uploadResult?.Location,
        });
        s3UploadDone = true;
      }

      await job.updateProgress({
        percent: 40,
        message: "Uploading file to storage...",
      });

      const messages = buildMessages(
        clnText,
        jdText,
        region,
        industry,
        actor,
        persona,
        desiredSalary,
      );

      await job.updateProgress({
        percent: 50,
        message: "AI is analyzing your CV...",
      });

      const { provider, text } = await chatGenerate({
        messages,
        use: llmName || process.env.PROVIDER || "mistral",
        useStructuredOutput: true,
      });

      await job.updateProgress({
        percent: 80,
        message: "Processing AI response...",
      });

      const cleanJson = safeJson(text);

      // Fallback: LLM miss করলে job.data (user input) থেকে inject
      if (!cleanJson.actor) cleanJson.actor = actor;
      if (!cleanJson.persona) cleanJson.persona = persona;
      if (!cleanJson.region) cleanJson.region = region;
      if (!cleanJson.industry) cleanJson.industry = industry;
      if (!cleanJson.jdText) cleanJson.jdText = jdText;
      if (cleanJson.desiredSalary == null)
        cleanJson.desiredSalary = desiredSalary;

      const parsed = analysisZ.parse(cleanJson);

      // Calculate overall score and inject model meta BEFORE saving to DB
      calculateOverallScore(parsed);
      modelMeta(parsed, provider, llmName);

      parsed.filename = fileInfo.filename;
      parsed.version = 1;
      parsed.isLatest = true;

      await job.updateProgress({
        percent: 90,
        message: "Saving results...",
      });

      session.startTransaction();
      transactionStarted = true;

      const [savedResume] = await resumeModel.create(
        [
          {
            clerkUserId: userId,
            provider,
            filename: fileInfo.filename,
            fileUrl: uploadResult?.Location,
            originalFilename: fileInfo.originalname,
            fileType: fileInfo.mimetype,
            size: fileInfo.size,
            target: {
              actor: parsed?.actor,
              region: parsed?.region,
              lastJdText: parsed?.jdText,
              industry: parsed?.industry,
              persona: parsed?.persona,
              lastDesiredSalary: parsed?.desiredSalary,
            },
            resumeSections: {
              clnRawText: clnText,
              personalInfo: parsed?.resumeSections?.personalInfo,
              summary: parsed?.resumeSections?.summary,
              experience: parsed?.resumeSections?.experience,
              education: parsed?.resumeSections?.education,
              skills: parsed?.resumeSections?.skills,
              projects: parsed?.resumeSections?.projects,
              certifications: parsed?.resumeSections?.certifications,
              awards: parsed?.resumeSections?.awards,
              publications: parsed?.resumeSections?.publications,
              volunteer: parsed?.resumeSections?.volunteer,
              additional: parsed?.resumeSections?.additional,
            },
          },
        ],
        { session },
      );

      parsed.resumeId = savedResume._id;
      parsed.provider = provider;

      const [savedAnalysis] = await analysisModel.create([parsed], { session });

      if (!savedAnalysis) throw new Error("Failed to save analysis.");

      await resumeModel.findByIdAndUpdate(
        savedResume._id,
        {
          latestAnalysisId: savedAnalysis._id,
          $push: { analysisHistory: savedAnalysis._id },
        },
        { session },
      );

      await session.commitTransaction();
      transactionStarted = false;

      await job.updateProgress({
        percent: 100,
        message: "Analysis complete!",
      });

      await safeDel(`resumes:${userId}:*`);

      // Audit log - Analysis completed
      await AuditLogger.resumeAnalysisCompleted(
        userId,
        savedResume._id,
        savedAnalysis._id,
        {
          score: parsed?.scores?.overall,
          provider,
          processingTime: Date.now() - job.processedOn,
        },
      );

      // Send Analysis Complete Email
      const user = await UserModel.findOne({ clerkUserId: userId })
        .select("email firstName")
        .lean();

      await sendAnalysisCompleteEmail(
        user?.email,
        user?.firstName || "Hi there",
        parsed,
      );

      return {
        id: savedResume._id,
        analysisId: savedAnalysis._id,
        fileUrl: uploadResult?.Location,
        name: fileInfo.originalname,
        storedAs: fileInfo.filename,
        path: tmpPath,
        size: +(fileInfo.size / 1_000_000).toFixed(2),
        provider,
        analysisResult: parsed,
        comparison: null,
        meta: { chars: rawText.length },
      };
    } catch (err) {
      if (transactionStarted) await session.abortTransaction();
      console.error("❌ Worker error details:", {
        message: err.message,
        stack: err.stack,
        name: err.name,
      });
      throw err;
    } finally {
      session.endSession();
      try {
        // Only delete temp file when we are certain it's no longer needed:
        // 1. s3UploadDone — file is safely in S3, retries use _cachedFileUrl
        // 2. Last attempt — no more retries, clean up regardless
        const maxAttempts = job.opts?.attempts ?? 3;
        const isLastAttempt = job.attemptsMade >= maxAttempts - 1;
        if (tmpPath && (s3UploadDone || isLastAttempt)) {
          await fs.promises.unlink(tmpPath);
          tmpPath = null;
        }
      } catch (err) {
        console.error("Error cleaning up temp file:", err);
      }
    }
  },
  {
    connection: redis,
    concurrency: 5,
  },
);

worker.on("completed", (job) => {
  console.log(`✅ Job ${job.id} completed`);
});

worker.on("failed", async (job, err) => {
  console.error(`❌ Job ${job.id} failed:`, err.message);
  //Failed email
  try {
    const { userId, fileInfo } = job.data;
    // Audit log - Analysis failed
    await AuditLogger.resumeAnalysisFailed(userId, null, err.message);
    // Send Analysis Failed Email
    const user = await UserModel.findOne({ clerkUserId: userId })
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

worker.on("stalled", (jobId) => {
  console.warn(`⚠️ Job ${jobId} stalled`);
});

process.on("SIGTERM", async () => {
  await worker.close();
  process.exit(0);
});

module.exports = worker;
