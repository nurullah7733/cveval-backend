const { faker } = require("@faker-js/faker");

class TestFactories {
  static createUser(overrides = {}) {
    return {
      keycloakUserId: "test_" + faker.string.uuid(),
      email: faker.internet.email(),
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      subscription: { status: "free" },
      isDeleted: false,
      ...overrides,
    };
  }

  static createResume(userId, overrides = {}) {
    return {
      keycloakUserId: userId,
      originalFilename: faker.system.fileName({ extension: "pdf" }),
      filename: faker.system.fileName({ extension: "pdf" }),
      fileUrl: faker.internet.url(),
      fileType: "application/pdf",
      size: faker.number.int({ min: 10000, max: 500000 }),
      provider: "mistral",
      target: {
        actor: "candidate",
        region: "germany",
        persona: "professional_level",
        industry: "Software/Web",
        desiredSalary: "75000",
        jdText:
          "mern stack developer with 3 years of experience in building web applications",
        llmName: "mistral",
      },
      resumeSections: {
        personalInfo: {
          fullName: faker.person.fullName(),
          email: faker.internet.email(),
          phone: faker.phone.number(),
          location: faker.location.city(),
        },
        skills: {
          technical: ["JavaScript", "Node.js", "MongoDB"],
          programming: ["JavaScript", "Python"],
          frameworks: [],
          databases: [],
          tools: [],
          soft: [],
          languages: [],
        },
      },
      isDeleted: false,
      ...overrides,
    };
  }

  static createAnalysis(resumeId, overrides = {}) {
    return {
      resumeId,
      provider: "mistral",
      actor: "candidate",
      scores: { overall: faker.number.int({ min: 40, max: 95 }) },
      breakdown: {
        structure: faker.number.int({ min: 40, max: 95 }),
        language: faker.number.int({ min: 40, max: 95 }),
        keywords: faker.number.int({ min: 40, max: 95 }),
        experience: faker.number.int({ min: 40, max: 95 }),
      },
      version: 1,
      isLatest: true,
      suggestions: [],
      ...overrides,
    };
  }
}

module.exports = TestFactories;
