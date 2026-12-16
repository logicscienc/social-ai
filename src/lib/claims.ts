const risky = /\bguaranteed\b|\bbest\b|#1\b|\bnumber one\b|100%|\bcheapest\b|\bcure[sd]?\b|\brisk[- ]free\b|\d+% off/gi;

export function findUnsupportedClaims(text: string, business: string) {
  const source = business.toLowerCase();
  return (text.match(risky) ?? [])
    .filter((c) => !source.includes(c.toLowerCase()))
    .map((c) => `Unsupported claim: "${c}"`);
}