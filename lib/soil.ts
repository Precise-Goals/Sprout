// Simplified USDA soil texture class from sand/silt/clay percentages.
export function soilTexture(
  sand?: number | null,
  silt?: number | null,
  clay?: number | null
): string | null {
  if (sand == null || clay == null) return null;
  const si = silt ?? Math.max(0, 100 - sand - clay);
  if (clay >= 40) return si >= 40 ? "silty clay" : sand >= 45 ? "sandy clay" : "clay";
  if (clay >= 27) return sand >= 45 ? "sandy clay loam" : si >= 40 ? "silty clay loam" : "clay loam";
  if (sand >= 85) return "sand";
  if (sand >= 70) return "loamy sand";
  if (si >= 80) return "silt";
  if (si >= 50) return "silt loam";
  if (sand >= 52) return "sandy loam";
  return "loam";
}

/** Short, plain-language note about a pH value. */
export function phNote(ph?: number | null): string {
  if (ph == null) return "No reading";
  if (ph < 5.5) return "Acidic — consider liming";
  if (ph > 7.8) return "Alkaline — consider sulfur";
  if (ph >= 6 && ph <= 7.5) return "Ideal for most crops";
  return "Acceptable";
}
