const { extractTextViaService } = require("../../apiClients/extractionService");
const { redis, safeGet, safeSet, safeDel } = require("../../utils/redis");
const analysisQueue = require("../../infrastructure/queue/analysisQueue");

const mongoose = require("mongoose");

const fs = require("fs");
const { s3, deleteFileFromS3, uploadFileToS3 } = require("../../utils/s3");
const { buildObjectKey } = require("../../utils/buildObjectKeyForPdfName");

const analysisModel = require("../../models/analysisModel");
const resumeModel = require("../../models/resumeModel");

const listService = require("../../services/listServices");

const getDetailsByIdOneJoinService = require("../../services/getDetailsByOneJoinServices");
const {
  generateDetailedComparison,
} = require("../../utils/resumeAnalysisComparison");
const reAnalysisQueue = require("../../infrastructure/queue/reAnalysisQueue");
const AuditLogger = require("../../utils/auditLogger");
const { extractTextSmart } = require("../../utils/extractText");

// Analysis Controller
exports.resumeAnalysisController = async (req, res) => {
  const { jdText, region, industry, actor, persona, desiredSalary, llmName } =
    req.body;

  let tmpPath;

  try {
    const userId = req?.user?.userId;

    if (!req.file) {
      return res.status(400).json({
        status: "fail",
        data: 'Attach "file" (PDF, DOCX, TXT, or image).',
      });
    }

    tmpPath = req.file.path;

    const rawText = await extractTextSmart(tmpPath);
    // const bearerToken = req.headers.authorization?.split(" ")[1];
    // const rawText = await extractTextViaService(tmpPath, { bearerToken });
    // console.log("rawText", rawText);

    if (!rawText || rawText.trim().length < 30) {
      // Clean up tmp file on validation failure
      if (tmpPath) fs.unlink(tmpPath, () => {});
      return res.status(422).json({
        status: "fail",
        data: "File seems scanned or empty.",
        fix: "Try OCR or upload a text-based file.",
      });
    }

    // S3 upload in controller — so worker doesn't need tmpPath
    const uploadResult = await uploadFileToS3(
      s3,
      tmpPath,
      process.env.HETZNER_S3_BUCKET,
      buildObjectKey({ userId, fileOriginalName: req.file.originalname }),
      req.file.mimetype,
      userId,
      req.file.originalname,
    );

    // Tmp file delete — S3 upload done, no longer needed
    fs.unlink(tmpPath, () => {});
    tmpPath = null;

    // Queue job add — instant return (s3 URL passed, no tmpPath)
    const job = await analysisQueue.add("analyze", {
      fileUrl: uploadResult?.Location,
      rawText,
      userId,
      fileInfo: {
        filename: req.file.filename,
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
      },
      jdText,
      region,
      industry,
      actor,
      persona,
      desiredSalary,
      llmName,
    });

    // Audit log - Analysis started
    await AuditLogger.resumeAnalysisStarted(userId, null, req);

    // Instant response
    return res.status(200).json({
      status: "processing",
      message: "Analysis queued successfully",
      data: {
        jobId: job.id,
        filename: req.file.originalname,
      },
    });
  } catch (e) {
    if (tmpPath) fs.unlink(tmpPath, () => {});
    console.error("Queue failed:", e);
    return res.status(400).json({ status: "fail", data: e.message });
  }
};

// Re-Analysis Controller with 3 version limit (old versions auto deleted)
exports.resumeReAnalysisController = async (req, res) => {
  const {
    analysisId,
    prevImprovements,
    jdText,
    region,
    industry,
    actor,
    persona,
    desiredSalary,
    llmName,
  } = req.body;

  try {
    const userId = req?.user?.userId;

    // Validation
    if (!analysisId) {
      return res.status(400).json({
        status: "fail",
        data: "analysisId is required",
      });
    }

    const previousAnalysis = await analysisModel.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(analysisId) } },
      {
        $lookup: {
          from: "resumes",
          localField: "resumeId",
          foreignField: "_id",
          as: "resumeData",
        },
      },
      { $unwind: "$resumeData" },
      { $limit: 1 },
    ]);

    if (previousAnalysis.length === 0) {
      return res.status(400).json({
        status: "fail",
        data: "Analysis not found",
      });
    }

    // Security Check - User ownership verify
    if (previousAnalysis?.[0].resumeData?.keycloakUserId !== userId) {
      return res.status(400).json({
        status: "fail",
        data: "Unauthorized: You don't own this analysis",
      });
    }

    // clnRawText
    const resumeRawClnText =
      previousAnalysis[0].resumeData?.resumeSections?.clnRawText;

    if (!resumeRawClnText) {
      return res.status(400).json({
        status: "fail",
        data: "Resume raw text not found for reanalysis",
      });
    }
    // prevImprovements is -> improvements: summary, experience, skills, projects, education, certifications, awards. From old analysis
    const prevImprovementsJsonString = prevImprovements
      ? JSON.stringify(prevImprovements)
      : null;

    // Queue job add — instant return
    const job = await reAnalysisQueue.add("reanalyze", {
      userId,
      analysisId,
      previousAnalysis: previousAnalysis[0], // in worker
      resumeRawClnText,
      prevImprovementsJsonString,
      jdText,
      region,
      industry,
      actor,
      persona,
      desiredSalary,
      llmName,
    });

    await AuditLogger.log({
      userId,
      action: "resume.reanalysis.started",
      resource: "Analysis",
      resourceId: analysisId,
      result: "pending",
      severity: "info",
      source: "api",
      req,
    });

    return res.status(202).json({
      status: "processing",
      message: "Re-analysis queued successfully",
      data: {
        jobId: job.id,
        analysisId,
      },
    });
  } catch (e) {
    console.error("ReAnalysis queue failed:", e);
    return res.status(400).json({ status: "fail", data: e.message });
  }
};

// Get Analysis History
exports.getAnalysisHistoryController = async (req, res) => {
  try {
    const { resumeId } = req.params;
    const userId = req?.user?.userId;
    const cacheKey = `analysis:history:${userId}:${resumeId}`;

    if (!mongoose.Types.ObjectId.isValid(resumeId)) {
      return res.status(400).json({
        status: "fail",
        data: "Invalid resume ID in analysis history",
      });
    }

    // Cache check
    const cached = await safeGet(cacheKey);
    if (cached) {
      return res.status(200).json(cached);
    }

    const resume = await resumeModel.aggregate([
      {
        $match: {
          _id: new mongoose.Types.ObjectId(resumeId),
          keycloakUserId: userId,
        },
      },
      {
        $lookup: {
          from: "analyses",
          localField: "analysisHistory",
          foreignField: "_id",
          as: "versions",
        },
      },
      {
        $project: {
          versions: {
            $map: {
              input: "$versions",
              as: "version",
              in: {
                _id: "$$version._id",
                version: "$$version.version",
                createdAt: "$$version.createdAt",
                overallScore: "$$version.scores.overall",
                isLatest: "$$version.isLatest",
              },
            },
          },
        },
      },
    ]);

    const result = {
      status: "success",
      history: resume[0]?.versions?.sort((a, b) => b.version - a.version) || [],
    };

    // Cache save — 10 minutes
    await safeSet(cacheKey, result, 600);

    return res.status(200).json(result);
  } catch (e) {
    console.error(e);
    return res.status(400).json({ status: "fail", data: e.message });
  }
};

// Get Specific Version Analysis
exports.getAnalysisVersionController = async (req, res) => {
  try {
    const { analysisId } = req.params;
    const userId = req?.user?.userId;
    const cacheKey = `analysis:version:${userId}:${analysisId}`;

    // Cache check
    const cached = await safeGet(cacheKey);
    if (cached) {
      // Audit log - Analysis version viewed
      await AuditLogger.log({
        userId,
        action: "analysis.version.viewed",
        resource: "Analysis",
        resourceId: analysisId,
        result: "success",
        req,
      });
      return res.status(200).json(cached);
    }

    const analysis = await analysisModel.findById(analysisId).lean();

    if (!analysis) {
      return res.status(404).json({
        status: "fail",
        data: "Analysis version not found",
      });
    }

    const result = { status: "success", data: analysis };

    // Cache save — 30 minutes (individual version less likely to change, so longer cache)
    await safeSet(cacheKey, result, 1800);

    // Audit log - Analysis version viewed
    await AuditLogger.log({
      userId,
      action: "analysis.version.viewed",
      resource: "Analysis",
      resourceId: analysisId,
      result: "success",
      req,
    });
    return res.status(200).json(result);
  } catch (e) {
    console.error(e);
    return res.status(400).json({ status: "fail", data: e.message });
  }
};

// Detailed Comparison API (current vs previous or current vs specific)
exports.getDetailedComparisonController = async (req, res) => {
  const isPro = req.user?.isPro || false;
  try {
    const { resumeId, compareWith } = req.params;
    const userId = req?.user?.userId;
    const cacheKey = `analysis:comparison:${userId}:${resumeId}:${compareWith}`;

    if (!isPro) {
      return res.status(400).json({
        status: "fail",
        data: "Detailed comparison is a Pro feature. Please upgrade to access.",
      });
    }
    if (!mongoose.Types.ObjectId.isValid(resumeId)) {
      return res.status(400).json({
        status: "fail",
        data: "Invalid resume ID for detailed comparison",
      });
    }

    // Cache check
    const cached = await safeGet(cacheKey);
    if (cached) {
      // Audit log - Analysis comparison viewed
      await AuditLogger.log({
        userId,
        action: "analysis.comparison.viewed",
        resource: "Analysis",
        resourceId: resumeId,
        result: "success",
        metadata: { compareWith },
        req,
      });
      return res.status(200).json(cached);
    }

    const resume = await resumeModel
      .findOne({
        _id: resumeId,
        keycloakUserId: userId,
      })
      .lean();

    if (!resume) {
      return res.status(400).json({ status: "fail", data: "Resume not found" });
    }

    const currentAnalysis = await analysisModel
      .findById(resume.latestAnalysisId)
      .lean();

    let previousAnalysis;
    if (compareWith === "previous") {
      previousAnalysis = await analysisModel
        .findOne({
          filename: currentAnalysis.filename,
          version: currentAnalysis.version - 1,
        })
        .lean();
    } else {
      previousAnalysis = await analysisModel.findById(compareWith).lean();
    }

    if (!previousAnalysis) {
      return res.status(400).json({
        status: "fail",
        data: "No previous analysis found for comparison",
      });
    }

    const detailedComparison = generateDetailedComparison(
      previousAnalysis,
      currentAnalysis,
    );

    const result = {
      status: "success",
      comparison: detailedComparison,
      current: {
        version: currentAnalysis.version,
        date: currentAnalysis.createdAt,
        scores: currentAnalysis.scores,
        breakdown: currentAnalysis.breakdown,
      },
      previous: {
        version: previousAnalysis.version,
        date: previousAnalysis.createdAt,
        scores: previousAnalysis.scores,
        breakdown: previousAnalysis.breakdown,
      },
    };

    // Cache save — 15 minutes
    await safeSet(cacheKey, result, 900);

    // Audit log - Analysis comparison viewed
    await AuditLogger.log({
      userId,
      action: "analysis.comparison.viewed",
      resource: "Analysis",
      resourceId: resumeId,
      result: "success",
      metadata: { compareWith },
      req,
    });

    return res.status(200).json(result);
  } catch (e) {
    console.error(e);
    return res.status(400).json({ status: "fail", data: e.message });
  }
};

// get all resumes with search and pagination
exports.getAllResumesController = async (req, res) => {
  const userId = req?.user?.userId;
  const { pageNo, perPage, searchKeyword } = req.params;
  const cacheKey = `resumes:${userId}:${pageNo}:${perPage}:${searchKeyword}`;

  let searchRgx = { $regex: req.params.searchKeyword, $options: "i" };
  let searchArray = [
    { originalFilename: searchRgx },
    { "resumeSections.personalInfo.fullName": searchRgx },
    { "resumeSections.personalInfo.emails": searchRgx },
    { "target.actor": searchRgx },
    { "target.region": searchRgx },
    { "target.persona": searchRgx },
  ];
  try {
    // Step 1: Cache check
    const cached = await safeGet(cacheKey);
    if (cached) {
      return res.status(200).json(cached);
    }

    // Step 2: Cache miss → DB query
    const allResumesData = await listService(req, resumeModel, searchArray);

    // Step 3: Cache save — 5 minutes
    await safeSet(cacheKey, allResumesData, 300);

    return res.status(200).json(allResumesData);
  } catch (e) {
    console.error(e);
    return res.status(400).json({ status: "fail", data: e.message });
  }
};

// get resume details by id
exports.getDetailsAResumesController = async (req, res) => {
  const userId = req?.user?.userId;
  const resumeId = req.params.id;
  const cacheKey = `resume:${userId}:${resumeId}`;

  let joinStage1 = {
    $lookup: {
      from: "analyses",
      localField: "latestAnalysisId",
      foreignField: "_id",
      as: "analysesData",
    },
  };
  try {
    //Cache check
    const cached = await safeGet(cacheKey);
    if (cached) {
      // Audit log - Resume viewed
      await AuditLogger.log({
        userId,
        action: "resume.viewed",
        resource: "Resume",
        resourceId: resumeId,
        result: "success",
        req,
      });
      return res.status(200).json(cached);
    }

    // Cache miss → DB query with join
    const resumesData = await getDetailsByIdOneJoinService(
      req,
      resumeModel,
      joinStage1,
    );

    // empty check
    if (!resumesData?.data?.length) {
      return res.status(404).json({
        status: "fail",
        data: "Resume not found",
      });
    }

    // Cache save - 10 minutes
    await safeSet(cacheKey, resumesData, 600);

    // Audit log - Resume viewed
    await AuditLogger.log({
      userId,
      action: "resume.viewed",
      resource: "Resume",
      resourceId: resumeId,
      result: "success",
      req,
    });

    return res.status(200).json(resumesData);
  } catch (e) {
    console.error(e);
    return res.status(400).json({ status: "fail", data: e.message });
  }
};

// delete resume by id along with all its analysis versions
exports.deleteAResumesController = async (req, res) => {
  let id = req.params.id;
  let userId = req?.user?.userId;
  try {
    const resumeData = await resumeModel
      .find({
        _id: id,
        keycloakUserId: userId,
      })
      .lean();

    const fileUrl = resumeData[0]?.fileUrl;
    if (!resumeData[0]) {
      return res
        .status(404)
        .json({ status: "fail", data: "Resume not found or user not match." });
    }

    // Delete all analysis versions for this resume
    await analysisModel.deleteMany({
      _id: { $in: resumeData[0]?.analysisHistory },
    });

    await resumeModel.findByIdAndDelete(id);
    const url = new URL(fileUrl);
    const objectKey = url.pathname.split("/").slice(2).join("/");

    // delete file form hetzner s3 storage
    if (objectKey) {
      await deleteFileFromS3(s3, process.env.HETZNER_S3_BUCKET, objectKey);
    }

    // Cache invalidation
    await safeDel(`resume*:${userId}:*`);

    // Delete in audit logs
    await AuditLogger.resumeDeleted(userId, id, {
      filename: resumeData[0]?.originalFilename,
      deletedAnalyses: resumeData[0]?.analysisHistory?.length,
    });

    return res.status(200).json({
      status: "success",
      message: "Resume and all associated analyses deleted successfully.",
    });
  } catch (e) {
    console.error(e);
    return res.status(400).json({ status: "fail", data: e.message });
  }
};
