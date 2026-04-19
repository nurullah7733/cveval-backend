module.exports = {
  testEnvironment: "node",
  coverageDirectory: "./coverage",
  collectCoverageFrom: [
    "src/**/*.js",
    "!src/**/*.test.js",
    "!src/**/index.js",
    "!src/workers/*.js", // ←  workers off
    "!src/LLM/llm.js", // ← external API off
    "!src/LLM/*Prompt.js", // ← prompt files off
    "!src/utils/redis.js", // ← external service off
    "!src/utils/s3.js", // ← external service off
    "!src/utils/extractText.js", // ← file system off
    "!src/zod/*.js", // ← schema definitions off
    "!src/config/*.js", // ← config off
    "!src/models/*.js", // ← mongoose models off
    "!src/infrastructure/*.js", // ← queue setup off
    "!src/controllers/stripeController/*.js", // ← Stripe external
    "!src/controllers/exportPdfControllers/*.js", // ← PDF complex
    "!src/middlewares/fileUploadMiddleware.js", // ← multer external
    "!src/middlewares/authVerifyMiddleware.js", // ← auth logic off
  ],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
  moduleNameMapper: {
    "^jwks-rsa$": "<rootDir>/tests/__mocks__/jwks-rsa.js",
  },
  setupFilesAfterEnv: ["<rootDir>/tests/setup.js"],
  testTimeout: 30000,
};
