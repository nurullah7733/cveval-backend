process.env.NODE_ENV = "test";
process.env.FRONTEND_URL = "https://example.com";
process.env.RESEND_API_KEY = "test-key";
process.env.EMAIL_FROM = "test@example.com";
process.env.BYPASS_AUTH = "true";

// Redis mock — test এ real connection না করতে
jest.mock("ioredis", () => {
  const RedisMock = jest.fn().mockImplementation(() => ({
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue("OK"),
    del: jest.fn().mockResolvedValue(1),
    keys: jest.fn().mockResolvedValue([]),
    on: jest.fn(),
    connect: jest.fn(),
    disconnect: jest.fn(),
    quit: jest.fn().mockResolvedValue("OK"),
  }));
  return RedisMock;
});

// BullMQ mock
jest.mock("bullmq", () => ({
  Worker: jest.fn().mockImplementation(() => ({
    on: jest.fn(),
    close: jest.fn(),
  })),
  Queue: jest.fn().mockImplementation(() => ({
    add: jest.fn().mockResolvedValue({ id: "mock-job-id" }),
    getJob: jest.fn().mockResolvedValue(null),
    getWaitingCount: jest.fn().mockResolvedValue(0),
    on: jest.fn(),
    close: jest.fn(),
  })),
}));

// Resend mock
jest.mock("resend", () => ({
  Resend: jest.fn().mockImplementation(() => ({
    emails: {
      send: jest.fn().mockResolvedValue({
        data: { id: "mock-email-id" },
        error: null,
      }),
    },
  })),
}));

const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});
