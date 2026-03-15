const listOneJoinService = require("../../../src/services/listOneJoinServices");

// Mock DataModel
const mockAggregate = jest.fn();
const MockModel = { aggregate: mockAggregate };

const makeRequest = (overrides = {}) => ({
  params: {
    pageNo: "1",
    perPage: "10",
    searchKeyword: "0",
    ...overrides.params,
  },
  user: { userId: "test_user_123" },
  ...overrides,
});

const joinStage1 = {
  $lookup: {
    from: "analyses",
    localField: "_id",
    foreignField: "resumeId",
    as: "analyses",
  },
};
const searchArray = [{ name: { $regex: "test", $options: "i" } }];

describe("listOneJoinService()", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAggregate.mockResolvedValue([{ total: [], rows: [] }]);
  });

  // No search keyword
  it("should return data without search", async () => {
    const result = await listOneJoinService(
      makeRequest(),
      MockModel,
      searchArray,
      joinStage1,
    );
    expect(result.status).toBe("success");
    expect(mockAggregate).toHaveBeenCalledTimes(1);
  });

  // With search keyword
  it("should return data with search keyword", async () => {
    const result = await listOneJoinService(
      makeRequest({
        params: { pageNo: "1", perPage: "10", searchKeyword: "javascript" },
      }),
      MockModel,
      searchArray,
      joinStage1,
    );
    expect(result.status).toBe("success");
    expect(mockAggregate).toHaveBeenCalledTimes(1);
  });

  // DB error
  it("should return fail on DB error", async () => {
    mockAggregate.mockRejectedValueOnce(new Error("DB error"));
    const result = await listOneJoinService(
      makeRequest(),
      MockModel,
      searchArray,
      joinStage1,
    );
    expect(result.status).toBe("fail");
  });

  // Pagination
  it("should use correct pagination", async () => {
    await listOneJoinService(
      makeRequest({
        params: { pageNo: "2", perPage: "5", searchKeyword: "0" },
      }),
      MockModel,
      searchArray,
      joinStage1,
    );
    expect(mockAggregate).toHaveBeenCalledTimes(1);
    const pipeline = mockAggregate.mock.calls[0][0];
    const facet = pipeline.find((s) => s.$facet);
    expect(facet.$facet.rows[0].$skip).toBe(5); // (2-1)*5
  });
});
