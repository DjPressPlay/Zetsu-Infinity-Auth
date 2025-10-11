exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  const { password = "" } = JSON.parse(event.body || "{}");

  const glyphToCharMap = JSON.parse(process.env.INFINITY_MAP || "{}");

  const charToGlyphMap = {};
  for (const [glyph, letter] of Object.entries(glyphToCharMap)) {
    charToGlyphMap[letter] = glyph;
  }

  function encodeToGlyphSentence(text) {
    const words = text.trim().split(/\s+/);
    const encodedWords = words.map(word =>
      [...word].map(char => {
        const upper = char.toUpperCase();
        return charToGlyphMap[upper] || char;
      }).join("")
    );
    return `<\n${encodedWords.join("   ")}\n>`;
  }

  const encoded = encodeToGlyphSentence(password);

  return {
    statusCode: 200,
    body: encoded,
  };
};
