// encode.js
// Infinity password encoder module
// Generates and verifies password_hash values — no network, no Supabase.

const glyphToChar = {
  "—": "A", "\\": "B", "|": "C", "/": "D", "=": "E",
  "— —": "F", "— \\": "G", "— |": "H", "— /": "I", "— — —": "J",
  "— — \\": "K", "— — |": "L", "— — /": "M", "| |": "N", "| —": "O",
  "| \\": "P", "| /": "Q", "| | |": "R", "\\ — —": "S", "\\ | \\": "T",
  "\\ | /": "U", "/ | \\": "V", "/ / /": "W", "\\ \\ \\": "X",
  "/ / |": "Y", "\\ \\ |": "Z"
};
const charToGlyph = {};
for (const [g, c] of Object.entries(glyphToChar)) charToGlyph[c] = g;

/* ---------- core tools ---------- */
async function sha256Hex(text) {
  const data = new TextEncoder().encode(String(text));
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

function encodeInfinity(text) {
  const up = String(text).toUpperCase();
  return `<\n${[...up].map(ch => charToGlyph[ch] || ch).join(" ")}\n>`;
}

function decodeInfinity(sentence) {
  const raw = String(sentence).replace(/^<\n?/, "").replace(/\n?>$/, "").trim();
  const glyphs = Object.keys(glyphToChar).sort((a,b)=>b.length-a.length);
  let buf = raw.replace(/\s+/g, "");
  let out = "";
  while (buf.length) {
    let matched = false;
    for (const g of glyphs) {
      const gs = g.replace(/\s+/g, "");
      if (buf.startsWith(gs)) {
        out += glyphToChar[g];
        buf = buf.slice(gs.length);
        matched = true;
        break;
      }
    }
    if (!matched) { out += buf[0]; buf = buf.slice(1); }
  }
  return out.toLowerCase();
}

/* ---------- exported logic ---------- */
// buildPasswordHash: full encode + verify cycle
async function buildPasswordHash(rawPassword) {
  const hex = await sha256Hex(rawPassword);
  const encoded = encodeInfinity(hex);
  const compact = encoded.replace(/\s+/g, "");
  const decoded = decodeInfinity(encoded);
  if (decoded !== hex) throw new Error("Infinity verification failed");
  return compact;  // verified password_hash
}

// verifyPasswordHash: confirm stored hash matches new input
async function verifyPasswordHash(rawPassword, storedHash) {
  const testHash = await buildPasswordHash(rawPassword);
  return testHash === storedHash;
}

/* ---------- exports ---------- */
if (typeof window !== "undefined") {
  window.buildPasswordHash = buildPasswordHash;
  window.verifyPasswordHash = verifyPasswordHash;
}
export { buildPasswordHash, verifyPasswordHash };
