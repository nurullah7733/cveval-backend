const EXTRACTION_BASE_URL =
  process.env.EXTRACTION_SERVICE_URL || "http://localhost:8800";
const EXTRACTION_EMAIL = process.env.EXTRACTION_SERVICE_EMAIL;
const EXTRACTION_PASSWORD = process.env.EXTRACTION_SERVICE_PASSWORD;

async function anonymizeText(text) {
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };

  if (EXTRACTION_EMAIL && EXTRACTION_PASSWORD) {
    const credentials = Buffer.from(
      `${EXTRACTION_EMAIL}:${EXTRACTION_PASSWORD}`,
    ).toString("base64");
    headers["Authorization"] = `Basic ${credentials}`;
  }

  const res = await fetch(`${EXTRACTION_BASE_URL}/api/extract/anonymize`, {
    method: "POST",
    headers,
    body: JSON.stringify({ text }),
  });

  if (!res.ok) {
    const errorBody = await res.text().catch(() => "Unknown error");
    throw new Error(
      `Anonymization service error (${res.status}): ${errorBody}`,
    );
  }

  const anonymizedText = await res.json();
  return anonymizedText;
}

module.exports = { anonymizeText };
