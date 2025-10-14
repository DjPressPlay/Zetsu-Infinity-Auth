// netlify/functions/encode.js
import crypto from "node:crypto";

const SUPABASE_URL = "https://mxjjkvudfapooaftftzp.supabase.co";
const SUPABASE_SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE; // set this in Netlify

function encodeString(str) {
  return crypto.createHash("sha256").update(str).digest("hex");
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Use POST" };
  }

  try {
    const { email, password, display_name } = JSON.parse(event.body || "{}");
    if (!email || !password)
      return { statusCode: 400, body: "Missing email or password" };

    const encoded = encodeString(password);

    // === Check if user exists ===
    const checkRes = await fetch(`${SUPABASE_URL}/rest/v1/infinity_users?email=eq.${email}`, {
      headers: {
        apikey: SUPABASE_SERVICE_ROLE,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE}`,
      },
    });
    const existing = await checkRes.json();

    if (existing.length) {
      const user = existing[0];
      if (user.encode === encoded) {
        return {
          statusCode: 200,
          body: JSON.stringify({ message: "Login success", user }),
        };
      } else {
        return { statusCode: 401, body: JSON.stringify({ error: "Invalid password" }) };
      }
    }

    // === Insert new user ===
    const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/infinity_users`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_SERVICE_ROLE,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE}`,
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

    const newUser = await insertRes.json();

    if (!insertRes.ok) {
      throw new Error(JSON.stringify(newUser));
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ message: "Signup success", user: newUser[0] }),
    };
  } catch (err) {
    console.error("ZTAB encode.js error:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
}
