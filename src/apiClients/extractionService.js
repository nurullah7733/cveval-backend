const fs = require("fs");
const path = require("path");

const DIEPA_API_BASE_URL = process.env.DIEPA_API_BASE_URL;

async function extractTextViaService(filePath, { structured = false, bearerToken } = {}) {
  const fileBuffer = await fs.promises.readFile(filePath);
  const fileName = path.basename(filePath);

  const formData = new FormData();
  formData.append("file", new Blob([fileBuffer]), fileName);

  const headers = {};

  if (bearerToken) {
    headers["Authorization"] = `Bearer ${bearerToken}`;
  }

  const url = `${DIEPA_API_BASE_URL}/api/extract/text${structured ? "?structured=true" : ""}`;

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!res.ok) {
    const errorBody = await res.text().catch(() => "Unknown error");
    throw new Error(`Extraction service error (${res.status}): ${errorBody}`);
  }

  const data = await res.json();

  if (structured) {
    return data;
  }

  const text = typeof data === "string" ? data : data?.extracted_text || data?.text || "";

  if (!text || text.trim().length === 0) {
    throw new Error("Extraction service returned empty text.");
  }

  return text.trim();
}

module.exports = { extractTextViaService };
