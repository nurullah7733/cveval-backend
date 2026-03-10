function calculateOverallScore(parsed) {
  if (parsed.scores?.overall) return parsed;

  if (!parsed.breakdown) return parsed;

  const { structure, language, keywords, experience } = parsed.breakdown;
  const overall = Math.round(
    (structure + language + keywords + experience) / 4,
  );
  parsed.scores = { overall };
  return parsed;
}

module.exports = { calculateOverallScore };
