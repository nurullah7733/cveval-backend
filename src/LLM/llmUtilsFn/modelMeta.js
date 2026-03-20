function modelMeta(parsed, provider, llmName, version = "1.0") {
  parsed.modelMeta = {
    provider: provider || "unknown",
    model: llmName || process.env.PROVIDER || "unknown",
    promptVersion: version,
  };
  return parsed;
}

module.exports = { modelMeta };
