exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      body: "Method Not Allowed",
    };
  }

  const body = JSON.parse(event.body || "{}");
  const { email, password, display_name } = body;

  // === SHA-256 Placeholder ===
  const hashed = `sha256(${password})`; // TODO: replace with real SHA-256

  // === Infinity Code Placeholder ===
  const encoded = `∞encode(${hashed})`; // TODO: replace with Infinity Code

  // === Supabase Insert ===
  const SUPABASE_URL = process.env.SUPABASE_URL;
  const SUPABASE_KEY = process.env.SUPABASE_KEY;

  const res = await fetch(`${SUPABASE_URL}/rest/v1/infinity_users`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": SUPABASE_KEY,
      "Authorization": `Bearer ${SUPABASE_KEY}`,
      "Prefer": "return=minimal"
    },
    body: JSON.stringify({
      email,
      ENCODE: encoded,
      display_name
    })
  });

  if (res.ok) {
    return {
      statusCode: 200,
      body: JSON.stringify({ encoded })
    };
  } else {
    return {
      statusCode: res.status,
      body: JSON.stringify({ error: "Insert failed" })
    };
  }
};
