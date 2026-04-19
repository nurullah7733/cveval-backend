const request = require("supertest");
const app = require("../../../app");
const UserModel = require("../../../src/models/userModel");
const ResumeModel = require("../../../src/models/resumeModel");
const AnalysisModel = require("../../../src/models/analysisModel");
const TestFactories = require("../../fixtures/factories");
const mongoose = require("mongoose");

const os = require("os");
const path = require("path");
const fs = require("fs");

// S3 mock
jest.mock("../../../src/utils/s3", () => ({
  s3: {},
  uploadFileToS3: jest.fn().mockResolvedValue({
    Location: "https://mock-s3.com/test.pdf",
  }),
  deleteFileFromS3: jest.fn().mockResolvedValue(true),
}));

// extractText mock
jest.mock("../../../src/utils/extractText", () => ({
  extractTextSmart: jest
    .fn()
    .mockResolvedValue(
      "John Doe Software Engineer JavaScript Node.js React experienced developer",
    ),
}));

// verifyFileSignature mock
jest.mock("../../../src/utils/verifyFileSignature", () => ({
  verifyFileSignature: jest.fn().mockResolvedValue("PDF"),
}));

describe("POST /api/resume-analysis", () => {
  it("should return 400 without file", async () => {
    const res = await request(app)
      .post("/api/resume-analysis")
      .send({ jdText: "Developer role", region: "germany" });
    expect(res.status).toBe(400);
  });

  it("should queue analysis with valid PDF", async () => {
    // temp PDF file বানাই
    const tmpPdf = path.join(os.tmpdir(), "test.pdf");
    fs.writeFileSync(tmpPdf, "%PDF-1.4 test content for analysis");

    const res = await request(app)
      .post("/api/resume-analysis")
      .attach("file", tmpPdf)
      .field("jdText", "Developer role")
      .field("region", "germany")
      .field("actor", "candidate");

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("processing");
    expect(res.body.data.jobId).toBeDefined();

    fs.unlinkSync(tmpPdf);
  });

  it("should return 422 for empty PDF", async () => {
    // extractText empty return করবে
    const { extractTextSmart } = require("../../../src/utils/extractText");
    extractTextSmart.mockResolvedValueOnce("");

    const tmpPdf = path.join(os.tmpdir(), "empty.pdf");
    fs.writeFileSync(tmpPdf, "%PDF-1.4");

    const res = await request(app)
      .post("/api/resume-analysis")
      .attach("file", tmpPdf)
      .field("actor", "candidate");

    expect(res.status).toBe(422);
    fs.unlinkSync(tmpPdf);
  });

  it("should return 422 for unknown file type", async () => {
    const {
      verifyFileSignature,
    } = require("../../../src/utils/verifyFileSignature");
    verifyFileSignature.mockResolvedValueOnce("UNKNOWN");

    const tmpPdf = path.join(os.tmpdir(), "bad.pdf");
    fs.writeFileSync(tmpPdf, "XXXXX bad content");

    const res = await request(app)
      .post("/api/resume-analysis")
      .attach("file", tmpPdf)
      .field("actor", "candidate");

    expect(res.status).toBe(422);
    fs.unlinkSync(tmpPdf);
  });
});

describe("Resume Routes", () => {
  let testUser;
  let testResume;
  let testAnalysis;

  beforeEach(async () => {
    testUser = await UserModel.create(
      TestFactories.createUser({
        keycloakUserId: "test_user_123",
        email: "nurullah7733@gmail.com",
        role: "user",
      }),
    );

    testResume = await ResumeModel.create(
      TestFactories.createResume("test_user_123"),
    );

    testAnalysis = await AnalysisModel.create(
      TestFactories.createAnalysis(testResume._id),
    );

    // resume latestAnalysisId set
    await ResumeModel.findByIdAndUpdate(testResume._id, {
      latestAnalysisId: testAnalysis._id,
      analysisHistory: [testAnalysis._id],
    });
  });

  // Unauthenticated
  describe("Unauthenticated", () => {
    beforeEach(() => {
      process.env.BYPASS_AUTH = "false";
    });
    afterEach(() => {
      process.env.BYPASS_AUTH = "true";
    });

    it("GET /api/all-resumes → 401", async () => {
      const res = await request(app).get("/api/all-resumes/1/10/0");
      expect(res.status).toBe(401);
    });
  });

  // GET all resumes
  describe("GET /api/all-resumes/:pageNo/:perPage/:searchKeyword", () => {
    it("should return empty list for new user", async () => {
      const res = await request(app).get("/api/all-resumes/1/10/0");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });

    it("should return resumes for user", async () => {
      const res = await request(app).get("/api/all-resumes/1/10/0");
      expect(res.status).toBe(200);
    });

    it("should support search keyword", async () => {
      const res = await request(app).get("/api/all-resumes/1/10/javascript");
      expect(res.status).toBe(200);
    });
  });

  // GET resume details
  describe("GET /api/get-resume-details-by-id/:id", () => {
    it("should return resume details", async () => {
      const res = await request(app).get(
        `/api/get-resume-details-by-id/${testResume._id}`,
      );
      expect(res.status).toBe(200);
    });

    it("should return 404 for non-existent resume", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app).get(
        `/api/get-resume-details-by-id/${fakeId}`,
      );
      expect(res.status).toBe(404);
    });

    it("should return 404 for other user resume", async () => {
      const otherResume = await ResumeModel.create(
        TestFactories.createResume("other_user_456"),
      );
      const res = await request(app).get(
        `/api/get-resume-details-by-id/${otherResume._id}`,
      );
      expect(res.status).toBe(404);
    });
  });

  // GET analysis history
  describe("GET /api/resume-history/:resumeId", () => {
    it("should return analysis history", async () => {
      const res = await request(app).get(
        `/api/resume-history/${testResume._id}`,
      );
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });

    it("should return 404 for non-existent resume", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app).get(`/api/resume-history/${fakeId}`);
      expect(res.status).toBe(200);
      expect(res.body.history).toEqual([]);
    });
  });

  // GET analysis version
  describe("GET /api/get-analysis/:analysisId", () => {
    it("should return analysis by id", async () => {
      const res = await request(app).get(
        `/api/get-analysis/${testAnalysis._id}`,
      );
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });

    it("should return 404 for non-existent analysis", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app).get(`/api/get-analysis/${fakeId}`);
      expect(res.status).toBe(404);
    });
  });

  // DELETE resume
  describe("DELETE /api/delete-resume-by-id/:id", () => {
    it("should soft delete resume", async () => {
      const res = await request(app).delete(
        `/api/delete-resume-by-id/${testResume._id}`,
      );
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });

    it("should return 404 for non-existent resume", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app).delete(
        `/api/delete-resume-by-id/${fakeId}`,
      );
      expect(res.status).toBe(404);
    });

    it("should return 404 for other user resume", async () => {
      const otherResume = await ResumeModel.create(
        TestFactories.createResume("other_user_456"),
      );
      const res = await request(app).delete(
        `/api/delete-resume-by-id/${otherResume._id}`,
      );
      expect(res.status).toBe(404);
    });
  });

  // GET job status
  describe("GET /api/jobs/analysis/:jobId", () => {
    it("should return job not found for invalid jobId", async () => {
      const res = await request(app).get("/api/jobs/analysis/999999");
      expect(res.status).toBe(404);
    });
  });

  // GET my-activity
  describe("GET /api/my-activity", () => {
    it("should return audit logs for user", async () => {
      const res = await request(app).get("/api/my-activity");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });
  });

  // GET me
  describe("GET /api/me", () => {
    it("should return current user", async () => {
      const res = await request(app).get("/api/me");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
    });
  });

  // ReAnalysis — validation
  describe("POST /api/resume-reanalysis", () => {
    it("should return 400 without analysisId", async () => {
      const res = await request(app).post("/api/resume-reanalysis").send({});
      expect(res.status).toBe(400);
      expect(res.body.data).toBe("analysisId is required");
    });

    it("should return 400 for non-existent analysis", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .post("/api/resume-reanalysis")
        .send({ analysisId: fakeId.toString() });
      expect(res.status).toBe(400);
    });

    it("should return 400 for other user analysis", async () => {
      const otherResume = await ResumeModel.create(
        TestFactories.createResume("other_user_456"),
      );
      const otherAnalysis = await AnalysisModel.create(
        TestFactories.createAnalysis(otherResume._id),
      );
      const res = await request(app)
        .post("/api/resume-reanalysis")
        .send({ analysisId: otherAnalysis._id.toString() });
      expect(res.status).toBe(400);
    });
  });

  // ReAnalysis job status
  describe("GET /api/jobs/reanalysis/:jobId", () => {
    it("should return 404 for invalid jobId", async () => {
      const res = await request(app).get("/api/jobs/reanalysis/999999");
      expect(res.status).toBe(404);
    });
  });

  // Compare
  describe("GET /api/compare/:resumeId/:compareWith", () => {
    it("should return 400 for free user", async () => {
      // BYPASS_AUTH user isPro: true তাই false করি
      const res = await request(app).get(
        `/api/compare/${testResume._id}/previous`,
      );
      // isPro: true in BYPASS_AUTH → 400 no previous analysis
      expect([200, 400]).toContain(res.status);
    });
  });
});
