const {
  calculateOverallScore,
} = require("../../../src/LLM/llmUtilsFn/calculateScores");

describe("calculateOverallScore()", () => {
  // Case 1: scores already
  it("should keep existing scores.overall if already set", () => {
    const parsed = {
      scores: { overall: 85 },
      breakdown: { structure: 50, language: 50, keywords: 50, experience: 50 },
    };
    calculateOverallScore(parsed);
    expect(parsed.scores.overall).toBe(85);
  });

  // Case 2: scores null — breakdown থেকে calculate
  it("should calculate overall from breakdown when scores is null", () => {
    const parsed = {
      scores: null,
      breakdown: { structure: 60, language: 70, keywords: 80, experience: 90 },
    };
    calculateOverallScore(parsed);
    // 60 + 70 + 80 + 90 = 300
    expect(parsed.scores.overall).toBe(75); // average of 4 categories
  });

  // Case 3: scores missing — breakdown to calculate
  it("should calculate overall from breakdown when scores is missing", () => {
    const parsed = {
      breakdown: { structure: 50, language: 50, keywords: 50, experience: 50 },
    };
    calculateOverallScore(parsed);
    expect(parsed.scores.overall).toBe(50);
  });

  // Case 4: No breakdown
  it("should set overall to 0 if no breakdown", () => {
    const parsed = { scores: null };
    calculateOverallScore(parsed);
    expect(parsed.scores.overall).toBe(0);
  });

  // Case 5: breakdown partial — missing fields
  it("should handle missing breakdown fields with default 0", () => {
    const parsed = {
      scores: null,
      breakdown: { structure: 100 }, // other fields missing, treated as 0
    };
    calculateOverallScore(parsed);
    // 100 + 0 + 0 + 0 = 100 / 4 = 25
    expect(parsed.scores.overall).toBe(25);
  });

  // Case 6: return value
  it("should return the parsed object", () => {
    const parsed = {
      breakdown: { structure: 50, language: 50, keywords: 50, experience: 50 },
    };
    const result = calculateOverallScore(parsed);
    expect(result).toBe(parsed); // same reference
  });

  // Case 7: scores.overall already exists but is falsy (0) — should not recalculate
  it("should handle completely empty object", () => {
    const parsed = {}; // no scores, no breakdown
    calculateOverallScore(parsed);
    expect(parsed.scores.overall).toBe(0);
  });
});
