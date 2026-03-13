const {
  verifyFileSignature,
} = require("../../../src/utils/verifyFileSignature");
const fs = require("fs");
const path = require("path");
const os = require("os");

// Helper — temp file creation
async function createTempFile(content) {
  const tmpPath = path.join(os.tmpdir(), `test-${Date.now()}.bin`);
  await fs.promises.writeFile(tmpPath, content);
  return tmpPath;
}

describe("verifyFileSignature()", () => {
  const tmpFiles = [];

  afterAll(async () => {
    // cleanup
    for (const f of tmpFiles) {
      try {
        await fs.promises.unlink(f);
      } catch {}
    }
  });

  // PDF
  it("should detect PDF file", async () => {
    const tmpPath = await createTempFile("%PDF-1.4 rest of content");
    tmpFiles.push(tmpPath);
    const result = await verifyFileSignature(tmpPath);
    expect(result).toBe("PDF");
  });

  // DOCX
  it("should detect DOCX file", async () => {
    const tmpPath = await createTempFile("PK\x03\x04rest");
    tmpFiles.push(tmpPath);
    const result = await verifyFileSignature(tmpPath);
    expect(result).toBe("DOCX");
  });

  // TXT
  it("should detect TXT file with empty signature", async () => {
    const tmpPath = await createTempFile("     ");
    tmpFiles.push(tmpPath);
    const result = await verifyFileSignature(tmpPath);
    expect(result).toBe("TXT");
  });

  // UNKNOWN
  it("should return UNKNOWN for unrecognized file", async () => {
    const tmpPath = await createTempFile("XXXXX unknown format");
    tmpFiles.push(tmpPath);
    const result = await verifyFileSignature(tmpPath);
    expect(result).toBe("UNKNOWN");
  });

  // File not found
  it("should throw error if file does not exist", async () => {
    await expect(
      verifyFileSignature("/tmp/nonexistent-file-123.pdf"),
    ).rejects.toThrow();
  });
});
