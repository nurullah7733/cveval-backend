const {
  filterAnalysisForPlan,
} = require("../../../src/utils/visibilityAnalysisResult");

const mockAnalysis = {
  scores: { overall: 85 },
  breakdown: { structure: 80, language: 85, keywords: 90, experience: 85 },
  suggestions: ["Add certifications"],
  premiumInsights: {
    atsCoverage: { exactPct: 80 },
    skillGaps: [{ skill: "Docker", severity: 70 }],
  },
};

describe("filterAnalysisForPlan()", () => {
  // Premium plan
  describe("premium plan", () => {
    it("should return full data including premiumInsights", () => {
      const result = filterAnalysisForPlan(mockAnalysis, "premium");
      expect(result.premiumInsights).toBeDefined();
    });

    it("should return scores and breakdown", () => {
      const result = filterAnalysisForPlan(mockAnalysis, "premium");
      expect(result.scores.overall).toBe(85);
      expect(result.breakdown).toBeDefined();
    });
  });

  // Free plan
  describe("free plan", () => {
    it("should remove premiumInsights", () => {
      const result = filterAnalysisForPlan(mockAnalysis, "free");
      expect(result.premiumInsights).toBeUndefined();
    });

    it("should keep scores and breakdown", () => {
      const result = filterAnalysisForPlan(mockAnalysis, "free");
      expect(result.scores.overall).toBe(85);
      expect(result.breakdown).toBeDefined();
    });

    it("should keep suggestions", () => {
      const result = filterAnalysisForPlan(mockAnalysis, "free");
      expect(result.suggestions).toBeDefined();
    });
  });

  // Mongoose document (toObject)
  it("should handle mongoose document with toObject()", () => {
    const mongooseDoc = {
      ...mockAnalysis,
      toObject: () => ({ ...mockAnalysis }),
    };
    const result = filterAnalysisForPlan(mongooseDoc, "free");
    expect(result.premiumInsights).toBeUndefined();
  });

  // original object no mutation
  it("should not mutate original object", () => {
    filterAnalysisForPlan(mockAnalysis, "free");
    expect(mockAnalysis.premiumInsights).toBeDefined();
  });
});
