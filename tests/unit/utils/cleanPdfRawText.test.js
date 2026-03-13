const cleanPdfRawText = require("../../../src/utils/cleanPdfRawText");

describe("cleanPdfRawText()", () => {
  // Basic cleaning
  it("should replace multiple newlines with single space", () => {
    const result = cleanPdfRawText("Hello\n\n\nWorld");
    expect(result).toBe("Hello World");
  });

  it("should replace multiple spaces with single space", () => {
    const result = cleanPdfRawText("Hello     World");
    expect(result).toBe("Hello World");
  });

  it("should replace tabs with space", () => {
    const result = cleanPdfRawText("Hello\t\tWorld");
    expect(result).toBe("Hello World");
  });

  it("should trim leading and trailing spaces", () => {
    const result = cleanPdfRawText("   Hello World   ");
    expect(result).toBe("Hello World");
  });

  // Combined
  it("should handle mixed whitespace", () => {
    const result = cleanPdfRawText("Hello\n\t  \nWorld");
    expect(result).toBe("Hello World");
  });

  // Edge cases
  it("should handle empty string", () => {
    const result = cleanPdfRawText("");
    expect(result).toBe("");
  });

  it("should handle null by converting to string", () => {
    const result = cleanPdfRawText(null);
    expect(result).toBe("null");
  });

  it("should handle number input", () => {
    const result = cleanPdfRawText(123);
    expect(result).toBe("123");
  });

  it("should return clean text unchanged", () => {
    const result = cleanPdfRawText("Hello World");
    expect(result).toBe("Hello World");
  });
});
