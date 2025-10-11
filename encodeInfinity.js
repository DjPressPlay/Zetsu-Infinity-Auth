// encode.js
// Infinity password encoder module
// Generates and verifies password_hash values — no network, no Supabase.

// encodeInfinity.js
// Infinity password encoder — server-side, Node compatible

const crypto = require("crypto");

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

function sha256Hex(text) {
  return crypto.createHash("sha256").update(String(text)).digest("hex");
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

async function buildPasswordHash(rawPassword) {
  const hex = sha256Hex(rawPassword);
  const encoded = encodeInfinity(hex);
  const compact = encoded.replace(/\s+/g, "");
  const decoded = decodeInfinity(encoded);
  if (decoded !== hex) throw new Error("Infinity verification failed");
  return compact;
}

exports.handler = async (event) => {
  try {
    const { password } = JSON.parse(event.body || "{}");
    if (!password) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Missing password" }),
      };
    }

    const password_hash = await buildPasswordHash(password);

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password_hash }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
