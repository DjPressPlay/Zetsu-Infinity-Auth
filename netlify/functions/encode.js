// encode.js
// Infinity Password Encoder + Supabase Writer (ZTAB Auth)

// ===== Glyph Maps =====
const glyphToChar = {
  "—": "A", "\\": "B", "|": "C", "/": "D", "=": "E",
  "— —": "F", "— \\": "G", "— |": "H", "— /": "I", "— — —": "J",
  "— — \\": "K", "— — |": "L", "— — /": "M", "| |": "N", "| —": "O",
  "| \\": "P", "| /": "Q", "| | |": "R", "\\ — —": "S", "\\ | \\": "T",
  "\\ | /": "U", "/ | \\": "V", "/ / /": "W", "\\ \\ \\": "X",
  "/ / |": "Y", "\\ \\ |": "Z", "0": "0", "1": "1", "2": "2", "3": "3",
  "4": "4", "5": "5", "6": "6", "7": "7",
  "8": "8", "9": "9"
};

const charToGlyph = {};
for (const [g, c] of Object.entries(glyphToChar)) charToGlyph[c] = g;

// ===== SHA-256 Function =====
function sha256Hex(ascii) {
  const rightRotate = (value, amount) => (value >>> amount) | (value << (32 - amount));
  const maxWord = 2 ** 32;
  let result = "";

  const words = [];
  const asciiBitLength = ascii.length * 8;
  const hash = [];
  const k = [];
  let primeCounter = 0;

  const isPrime = n => {
    for (let i = 2, sqrtN = Math.sqrt(n); i <= sqrtN; i++) if (n % i === 0) return false;
    return true;
  };
  const frac = n => ((n - Math.floor(n)) * maxWord) | 0;

  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (isPrime(candidate)) {
      if (primeCounter < 8) hash[primeCounter] = frac(Math.pow(candidate, 1 / 2));
      k[primeCounter++] = frac(Math.pow(candidate, 1 / 3));
    }
  }

  ascii += "\x80";
  while ((ascii.length % 64) - 56) ascii += "\x00";
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words.push((asciiBitLength / maxWord) | 0);
  words.push(asciiBitLength);

  for (let j = 0; j < words.length;) {
    const w = words.slice(j, j += 16);
    const oldHash = hash.slice();

    for (let i = 16; i < 64; i++) {
      const s0 = rightRotate(w[i - 15], 7) ^ rightRotate(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rightRotate(w[i - 2], 17) ^ rightRotate(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }

    let [a, b, c, d, e, f, g, h] = hash;
    for (let i = 0; i < 64; i++) {
      const s1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + ch + k[i] + w[i]) | 0;
      const s0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) | 0;

      h = g; g = f; f = e;
      e = (d + temp1) | 0;
      d = c; c = b; b = a;
      a = (temp1 + temp2) | 0;
    }

    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + [a,b,c,d,e,f,g,h][i]) | 0;
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? "0" : "") + b.toString(16);
    }
  }
  return result;
}

// ===== Infinity Glyph Logic =====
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

// ===== Build Final Glyph Hash =====
async function buildPasswordHash(rawPassword) {
  const hex = sha256Hex(rawPassword);
  const encoded = encodeInfinity(hex);
  const compact = encoded.replace(/\s+/g, "");
  const decoded = decodeInfinity(encoded);
  if (decoded !== hex.toLowerCase()) throw new Error("Infinity verification failed");
  return compact;
}

// ===== Supabase Client =====
const { createClient } = require("@supabase/supabase-js");
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE
);

// ===== Netlify Handler =====
exports.handler = async (event) => {
  try {
    const { password, email, display_name } = JSON.parse(event.body || "{}");

    if (!password || typeof password !== "string" || password.trim() === "")
      return { statusCode: 400, body: JSON.stringify({ error: "Missing password" }) };
    if (!email || typeof email !== "string" || email.trim() === "")
      return { statusCode: 400, body: JSON.stringify({ error: "Missing email" }) };

    const encoded = await buildPasswordHash(password.trim());

    const { error } = await supabase.from("infinity_users").insert([{
      email,
      ENCODE: encoded,
      ...(display_name ? { display_name } : {})
    }]);

    if (error) throw error;

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ encoded })
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message })
    };
  }
};
