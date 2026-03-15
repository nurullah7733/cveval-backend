const {
  checkUserTierAndFilterData,
  filterAnalysisDataForFree,
} = require("../../../src/middlewares/checkUserTierAndFilterDataMiddleware");

// Mock analysis data
const mockAnalysis = {
  _id: "analysis_123",
  scores: { overall: 85 },
  breakdown: { structure: 80, language: 85, keywords: 90, experience: 85 },
  jobFit: {
    score: 80,
    keywordMatch: 75,
    skillsAlignment: 85,
    benchmark: "Good",
  },
  suggestions: [
    { text: "Add skills", priority: 1 },
    { text: "Improve summary", priority: 1 },
    { text: "Add certifications", priority: 2 },
    { text: "Add awards", priority: 3 },
  ],
  optimization: {
    skills: ["Docker", "Kubernetes"],
    keywordGaps: ["React", "Node.js", "TypeScript", "AWS", "Python"],
    certifications: ["AWS"],
  },
  careerPaths: [
    { industry: "Tech", roles: ["Developer"], accelerators: ["Learn AWS"] },
  ],
  trends: { direction: "up", note: "Growing demand" },
  resumeSections: { personalInfo: { fullName: "John" } },
  improvements: { summary: { after: "Improved summary" } },
  premiumInsights: {
    atsCoverage: { top3Actions: ["Add Docker", "Add AWS", "Add React"] },
  },
  actor: "candidate",
  persona: "professional_level",
  industry: "Software",
  jdText: "Developer role",
  desiredSalary: 50000,
  region: "germany",
  modelMeta: { provider: "mistral" },
};

describe("checkUserTierAndFilterData()", () => {
  const mockNext = jest.fn();

  beforeEach(() => jest.clearAllMocks());

  // Pro user — next call
  it("should call next for pro user", async () => {
    const middleware = checkUserTierAndFilterData();
    const req = { user: { isPro: true, userTier: "pro" } };
    const res = { json: jest.fn() };
    await middleware(req, res, mockNext);
    expect(mockNext).toHaveBeenCalled();
  });

  // Free user — next call
  it("should call next for free user", async () => {
    const middleware = checkUserTierAndFilterData();
    const req = { user: { isPro: false, userTier: "free" } };
    const res = { json: jest.fn() };
    await middleware(req, res, mockNext);
    expect(mockNext).toHaveBeenCalled();
  });

  // Free user — res.json override
  it("should override res.json for free user", async () => {
    const middleware = checkUserTierAndFilterData();
    const req = { user: { isPro: false } };
    const originalJson = jest.fn();
    const res = { json: originalJson };
    await middleware(req, res, mockNext);
    expect(res.json).not.toBe(originalJson); // override হয়েছে
  });

  // Pro user — res.json override
  it("should not filter data for pro user", async () => {
    const middleware = checkUserTierAndFilterData();
    const req = { user: { isPro: true } };
    const originalJson = jest.fn();
    const res = { json: originalJson };
    await middleware(req, res, mockNext);

    // json call  original call
    res.json({ data: mockAnalysis });
    expect(originalJson).toHaveBeenCalled();
  });

  // Free user — analysisResult filter
  it("should filter analysisResult for free user", async () => {
    const middleware = checkUserTierAndFilterData();
    const req = { user: { isPro: false } };
    const captured = {};
    const res = {
      json: function (data) {
        Object.assign(captured, data);
      },
    };
    await middleware(req, res, mockNext);

    res.json({ analysisResult: mockAnalysis });
    expect(captured.upgradeInfo).toBeDefined();
    expect(captured.upgradeInfo.userTier).toBe("free");
  });
});

describe("filterAnalysisDataForFree()", () => {
  // Basic fields kept
  it("should keep scores and breakdown", () => {
    const result = filterAnalysisDataForFree(mockAnalysis);
    expect(result.scores).toEqual(mockAnalysis.scores);
    expect(result.breakdown).toEqual(mockAnalysis.breakdown);
  });

  // Suggestions filtered — priority 1 only, max 3
  it("should keep only priority 1 suggestions max 3", () => {
    const result = filterAnalysisDataForFree(mockAnalysis);
    expect(result.suggestions.length).toBeLessThanOrEqual(3);
    expect(result.suggestions.every((s) => s.priority === 1)).toBe(true);
  });

  // keywordGaps limited to 3
  it("should limit keywordGaps to 3", () => {
    const result = filterAnalysisDataForFree(mockAnalysis);
    expect(result.optimization.keywordGaps.length).toBeLessThanOrEqual(3);
  });

  // careerPaths — accelerators removed
  it("should remove accelerators from careerPaths", () => {
    const result = filterAnalysisDataForFree(mockAnalysis);
    expect(result.careerPaths[0].accelerators).toBeUndefined();
    expect(result.careerPaths[0].roles).toBeDefined();
  });

  // premiumInsights — only top3Actions
  it("should keep only top3Actions from premiumInsights", () => {
    const result = filterAnalysisDataForFree(mockAnalysis);
    expect(result.premiumInsights.atsCoverage.top3Actions).toBeDefined();
    expect(result.premiumInsights.skillGaps).toBeUndefined();
  });

  // trends note overridden
  it("should override trends note for free user", () => {
    const result = filterAnalysisDataForFree(mockAnalysis);
    expect(result.trends.note).toBe(
      "Upgrade to Pro for detailed market analysis",
    );
  });

  // freeUserRestrictions added
  it("should add _freeUserRestrictions", () => {
    const result = filterAnalysisDataForFree(mockAnalysis);
    expect(result._freeUserRestrictions).toBeDefined();
    expect(result._freeUserRestrictions.hiddenFeatures.length).toBeGreaterThan(
      0,
    );
  });

  // resumeSections kept
  it("should keep resumeSections", () => {
    const result = filterAnalysisDataForFree(mockAnalysis);
    expect(result.resumeSections).toEqual(mockAnalysis.resumeSections);
  });
});
