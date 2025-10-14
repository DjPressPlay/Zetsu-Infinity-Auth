// netlify/functions/encode.js
import crypto from "node:crypto";

const SUPABASE_URL = "https://mxjjkvudfapooaftftzp.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_KEY; // set this securely in Netlify

function encodeString(str) {
  return crypto.createHash("sha256").update(str).digest("hex");
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Use POST" }) };
  }

  try {
    const { email, password, display_name } = JSON.parse(event.body || "{}");

    if (!email || !password) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Missing email or password" }),
      };
    }

    const encoded = encodeString(password);

    // === 1. Check if user exists ===
    const checkRes = await fetch(
      `${SUPABASE_URL}/rest/v1/infinity_users?email=eq.${encodeURIComponent(email)}`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
      }
    );

    if (!checkRes.ok) {
      throw new Error(`Supabase check failed: ${checkRes.statusText}`);
    }

    const existing = await checkRes.json();

    // === 2. If user exists, verify password ===
    if (existing.length > 0) {
      const user = existing[0];
      if (user.encode === encoded) {
        return {
          statusCode: 200,
          body: JSON.stringify({
            message: "Login success",
            user,
          }),
        };
      } else {
        return {
          statusCode: 401,
          body: JSON.stringify({ error: "Invalid password" }),
        };
      }
    }

    // === 3. If no user, create new record ===
    const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/infinity_users`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify([
        {
          email,
          encode: encoded,
          display_name: display_name || email.split("@")[0],
          created_at: new Date().toISOString(),
        },
      ]),
    });

    if (!insertRes.ok) {
      const errText = await insertRes.text();
      throw new Error(`Insert failed: ${errText}`);
    }

    const [newUser] = await insertRes.json();

    return {
      statusCode: 200,
      body: JSON.stringify({
        message: "Signup success",
        user: newUser,
      }),
    };
  } catch (err) {
    console.error("ZTAB encode.js error:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
}
