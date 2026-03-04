const config = {
  provider: process.env.PROVIDER || "openai",
  map: {
    openai: {
      baseURL: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
      apiKey: process.env.OPENAI_API_KEY || "",
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      maxTokens: 16000, // 16384 limit
    },
    deepseek: {
      baseURL: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com/v1",
      apiKey: process.env.DEEPSEEK_API_KEY || "",
      model: process.env.DEEPSEEK_MODEL || "deepseek-chat",
      maxTokens: 7000, // 8000 limit, safe margin
    },
    mistral: {
      baseURL: process.env.MISTRAL_BASE_URL || "https://api.mistral.ai/v1",
      apiKey: process.env.MISTRAL_API_KEY || "",
      model: process.env.MISTRAL_MODEL || "mistral-large-latest",
      maxTokens: 40000, // 40,960 limit
    },
  },
};

module.exports = { config };
