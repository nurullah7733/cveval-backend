const fs = require("fs");
const path = require("path");

const EXTRACTION_BASE_URL =
  process.env.EXTRACTION_SERVICE_URL || "http://localhost:8800";
const EXTRACTION_EMAIL = process.env.EXTRACTION_SERVICE_EMAIL;
const EXTRACTION_PASSWORD = process.env.EXTRACTION_SERVICE_PASSWORD;

async function extractTextViaService(filePath) {
  const fileBuffer = await fs.promises.readFile(filePath);
  const fileName = path.basename(filePath);

  const formData = new FormData();
  formData.append("file", new Blob([fileBuffer]), fileName);

  const headers = { Accept: "application/json" };

  if (EXTRACTION_EMAIL && EXTRACTION_PASSWORD) {
    const credentials = Buffer.from(
      `${EXTRACTION_EMAIL}:${EXTRACTION_PASSWORD}`,
    ).toString("base64");
    headers["Authorization"] = `Basic ${credentials}`;
  }

  const res = await fetch(`${EXTRACTION_BASE_URL}/api/extract/text`, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!res.ok) {
    const errorBody = await res.text().catch(() => "Unknown error");
    throw new Error(`Extraction service error (${res.status}): ${errorBody}`);
  }

  const json = await res.json();

  if (!json.success) {
    throw new Error(`Extraction failed: ${json.message || "Unknown error"}`);
  }

  const text = json.data?.extracted_text;

  if (!text || text.trim().length === 0) {
    throw new Error("Extraction service returned empty text.");
  }

  return text.trim();
}

module.exports = { extractTextViaService };
