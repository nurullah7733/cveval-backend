const safeJson = require("../../../src/utils/safeJson");

describe("safeJson()", () => {
  // Normal JSON
  it("should parse valid JSON", () => {
    const result = safeJson('{"name": "John", "age": 30}');
    expect(result).toEqual({ name: "John", age: 30 });
  });

  // JSON with extra text around it
  it("should extract JSON from text with prose around it", () => {
    const result = safeJson('Here is the result: {"score": 85} done');
    expect(result).toEqual({ score: 85 });
  });

  // Trailing comma repair
  it("should fix trailing comma in object", () => {
    const result = safeJson('{"name": "John",}');
    expect(result).toEqual({ name: "John" });
  });

  it("should fix trailing comma in array", () => {
    const result = safeJson('{"items": [1, 2, 3,]}');
    expect(result).toEqual({ items: [1, 2, 3] });
  });

  // Nested JSON
  it("should parse nested JSON", () => {
    const result = safeJson('{"scores": {"overall": 85}}');
    expect(result).toEqual({ scores: { overall: 85 } });
  });

  // Edge cases
  it("should return array JSON", () => {
    const result = safeJson("[1, 2, 3]");
    expect(result).toEqual([1, 2, 3]);
  });
});
