const listService = require("../../../src/services/listServices");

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
});

const searchArray = [{ originalFilename: { $regex: "test", $options: "i" } }];

describe("listService()", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAggregate.mockResolvedValue([{ total: [], rows: [] }]);
  });

  it("should return data without search", async () => {
    const result = await listService(makeRequest(), MockModel, searchArray);
    expect(result.status).toBe("success");
    expect(mockAggregate).toHaveBeenCalledTimes(1);
  });

  it("should return data with search keyword", async () => {
    const result = await listService(
      makeRequest({
        params: { pageNo: "1", perPage: "10", searchKeyword: "javascript" },
      }),
      MockModel,
      searchArray,
    );
    expect(result.status).toBe("success");
    expect(mockAggregate).toHaveBeenCalledTimes(1);
  });

  it("should use correct pagination skip", async () => {
    await listService(
      makeRequest({
        params: { pageNo: "3", perPage: "5", searchKeyword: "0" },
      }),
      MockModel,
      searchArray,
    );
    const pipeline = mockAggregate.mock.calls[0][0];
    const facet = pipeline.find((s) => s.$facet);
    expect(facet.$facet.rows[0].$skip).toBe(10); // (3-1)*5
  });

  it("should return fail on DB error", async () => {
    mockAggregate.mockRejectedValueOnce(new Error("DB error"));
    const result = await listService(makeRequest(), MockModel, searchArray);
    expect(result.status).toBe("fail");
  });
});
