const {
  buildObjectKey,
} = require("../../../src/utils/buildObjectKeyForPdfName.js");

describe("buildObjectKey()", () => {
  const userId = "user_123";
  const fileOriginalName = "My Resume.pdf";

  // Format check
  it("should start with cv-evaluator-pdfs prefix", () => {
    const key = buildObjectKey({ userId, fileOriginalName });
    expect(key).toMatch(/^cv-evaluator-pdfs\//);
  });

  it("should contain userId", () => {
    const key = buildObjectKey({ userId, fileOriginalName });
    expect(key).toContain(userId);
  });

  it("should contain date in YYYY-MM-DD format", () => {
    const key = buildObjectKey({ userId, fileOriginalName });
    const today = new Date();
    const y = today.getUTCFullYear();
    const m = String(today.getUTCMonth() + 1).padStart(2, "0");
    const d = String(today.getUTCDate()).padStart(2, "0");
    expect(key).toContain(`${y}-${m}-${d}`);
  });

  it("should replace spaces with underscores in filename", () => {
    const key = buildObjectKey({ userId, fileOriginalName: "My Resume.pdf" });
    expect(key).toContain("My_Resume.pdf");
    expect(key).not.toContain(" ");
  });

  // Uniqueness
  it("should generate unique keys", () => {
    const key1 = buildObjectKey({ userId, fileOriginalName });
    const key2 = buildObjectKey({ userId, fileOriginalName });
    expect(key1).not.toBe(key2);
  });

  // Path traversal protection
  it("should handle path traversal in filename", () => {
    const key = buildObjectKey({
      userId,
      fileOriginalName: "../../etc/passwd.pdf",
    });
    expect(key).not.toContain("../../");
    expect(key).toContain("passwd.pdf");
  });
});
