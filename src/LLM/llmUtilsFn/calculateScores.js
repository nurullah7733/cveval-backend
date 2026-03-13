function calculateOverallScore(parsed) {
  if (parsed.scores?.overall) return parsed;

  if (!parsed.breakdown) {
    parsed.scores = { overall: 0 };
    return parsed;
  }

  const {
    structure = 0,
    language = 0,
    keywords = 0,
    experience = 0,
  } = parsed.breakdown;
  const overall = Math.round(
    (structure + language + keywords + experience) / 4,
  );
  parsed.scores = { overall };
  return parsed;
}

module.exports = { calculateOverallScore };
