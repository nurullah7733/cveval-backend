const {
  generateComparison,
  generateDetailedComparison,
} = require("../../../src/utils/resumeAnalysisComparison");

// Test data helpers
const makePrevious = (overrides = {}) => ({
  scores: { overall: 60 },
  breakdown: { structure: 55, language: 60, keywords: 65, experience: 60 },
  suggestions: ["Add more skills", "Improve summary"],
  resumeSections: {
    skills: {
      programming: ["JavaScript"],
      frameworks: ["Express"],
      technical: ["Node.js"],
    },
  },
  createdAt: new Date("2026-01-01"),
  ...overrides,
});

const makeCurrent = (overrides = {}) => ({
  scores: { overall: 75 },
  breakdown: { structure: 70, language: 75, keywords: 80, experience: 75 },
  suggestions: ["Add certifications"],
  resumeSections: {
    skills: {
      programming: ["JavaScript", "TypeScript"],
      frameworks: ["Express", "NestJS"],
      technical: ["Node.js", "Docker"],
    },
  },
  createdAt: new Date("2026-02-01"),
  ...overrides,
});

describe("generateComparison()", () => {
  // null previous
  it("should return null if previous is null", () => {
    const result = generateComparison(null, makeCurrent());
    expect(result).toBeNull();
  });

  // score changes
  it("should calculate score change correctly", () => {
    const result = generateComparison(makePrevious(), makeCurrent());
    expect(result.scoreChanges.overall.previous).toBe(60);
    expect(result.scoreChanges.overall.current).toBe(75);
    expect(result.scoreChanges.overall.change).toBe(15);
  });

  // trend up
  it("should set trend to up when score improved", () => {
    const result = generateComparison(makePrevious(), makeCurrent());
    expect(result.scoreChanges.overall.trend).toBe("up");
  });

  // trend down
  it("should set trend to down when score declined", () => {
    const result = generateComparison(
      makePrevious(),
      makeCurrent({ scores: { overall: 50 } }),
    );
    expect(result.scoreChanges.overall.trend).toBe("down");
  });

  // trend same
  it("should set trend to same when score unchanged", () => {
    const result = generateComparison(
      makePrevious(),
      makeCurrent({ scores: { overall: 60 } }),
    );
    expect(result.scoreChanges.overall.trend).toBe("same");
  });

  // breakdown changes
  it("should calculate breakdown changes", () => {
    const result = generateComparison(makePrevious(), makeCurrent());
    expect(result.breakdownChanges.structure.change).toBe(15);
    expect(result.breakdownChanges.language.change).toBe(15);
    expect(result.breakdownChanges.keywords.change).toBe(15);
    expect(result.breakdownChanges.experience.change).toBe(15);
  });

  // summary improved
  it("should set overallTrend to improved when score up", () => {
    const result = generateComparison(makePrevious(), makeCurrent());
    expect(result.summary.overallTrend).toBe("improved");
    expect(result.summary.keyImprovements.length).toBeGreaterThan(0);
  });

  // summary declined
  it("should set overallTrend to declined when score down", () => {
    const result = generateComparison(
      makePrevious(),
      makeCurrent({ scores: { overall: 50 } }),
    );
    expect(result.summary.overallTrend).toBe("declined");
    expect(result.summary.areasNeedingWork.length).toBeGreaterThan(0);
  });
});

describe("generateDetailedComparison()", () => {
  // null previous
  it("should return null if previous is null", () => {
    const result = generateDetailedComparison(null, makeCurrent());
    expect(result).toBeNull();
  });

  // skills added
  it("should detect added skills", () => {
    const result = generateDetailedComparison(makePrevious(), makeCurrent());
    expect(result.skillsChanges.added).toContain("TypeScript");
    expect(result.skillsChanges.added).toContain("NestJS");
  });

  // skills removed
  it("should detect removed skills", () => {
    const result = generateDetailedComparison(
      makePrevious(),
      makeCurrent({
        resumeSections: {
          skills: {
            programming: ["TypeScript"],
            frameworks: [],
            technical: [],
          },
        },
      }),
    );
    expect(result.skillsChanges.removed).toContain("JavaScript");
    expect(result.skillsChanges.removed).toContain("Express");
  });

  // suggestions change
  it("should calculate suggestions count change", () => {
    const result = generateDetailedComparison(makePrevious(), makeCurrent());
    expect(result.suggestionsChanges.previousCount).toBe(2);
    expect(result.suggestionsChanges.currentCount).toBe(1);
    expect(result.suggestionsChanges.change).toBe(-1);
  });

  // timespan
  it("should calculate timespan in days", () => {
    const result = generateDetailedComparison(makePrevious(), makeCurrent());
    expect(result.timespan.days).toBe(31);
  });
});
