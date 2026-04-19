const getDetailsByIdOneJoinService = require("../../../src/services/getDetailsByOneJoinServices");

const mockAggregate = jest.fn();
const MockModel = { aggregate: mockAggregate };

const makeRequest = (id, overrides = {}) => ({
  params: { id },
  user: { userId: "test_user_123" },
  ...overrides,
});

describe("getDetailsByIdOneJoinService()", () => {
  const joinStage1 = {
    $lookup: {
      from: "analyses",
      localField: "_id",
      foreignField: "resumeId",
      as: "analyses",
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockAggregate.mockResolvedValue([{ _id: "123", title: "Test Resume" }]);
  });

  // Valid ObjectId
  it("should return data for valid ObjectId", async () => {
    const { Types } = require("mongoose");
    const validId = new Types.ObjectId().toString();
    const result = await getDetailsByIdOneJoinService(
      makeRequest(validId),
      MockModel,
      joinStage1,
    );
    expect(result.status).toBe("success");
    expect(mockAggregate).toHaveBeenCalledTimes(1);
  });

  // Invalid ObjectId
  it("should return fail for invalid ObjectId", async () => {
    const result = await getDetailsByIdOneJoinService(
      makeRequest("invalid-id"),
      MockModel,
      joinStage1,
    );
    expect(result.status).toBe("fail");
    expect(result.data).toBe("Invalid Id");
    expect(mockAggregate).not.toHaveBeenCalled();
  });

  // DB error
  it("should return fail on DB error", async () => {
    const { Types } = require("mongoose");
    const validId = new Types.ObjectId().toString();
    mockAggregate.mockRejectedValueOnce(new Error("DB error"));
    const result = await getDetailsByIdOneJoinService(
      makeRequest(validId),
      MockModel,
      joinStage1,
    );
    expect(result.status).toBe("fail");
  });

  // userId passed to query
  it("should filter by userId", async () => {
    const { Types } = require("mongoose");
    const validId = new Types.ObjectId().toString();
    await getDetailsByIdOneJoinService(
      makeRequest(validId),
      MockModel,
      joinStage1,
    );
    const pipeline = mockAggregate.mock.calls[0][0];
    const match = pipeline[0].$match;
    expect(match.keycloakUserId).toBe("test_user_123");
  });
});
