// netlify/functions/encode.js
import crypto from "node:crypto";

const SUPABASE_URL = "https://mxjjkvudfapooaftftzp.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_KEY; // secure in Netlify env vars

// === HELPERS ===
function encodeString(str) {
  return crypto.createHash("sha256").update(str).digest("hex");
}

function generateToken() {
  return crypto.randomBytes(24).toString("hex");
}

function nowPlusMinutes(minutes = 1) {
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

function nowISO() {
  return new Date().toISOString();
}

// === MAIN HANDLER ===
export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Use POST" }) };
  }

  try {
    const { email, password, display_name, device_id, mode } = JSON.parse(event.body || "{}");

    if (!email || !password) {
      return { statusCode: 400, body: JSON.stringify({ error: "Missing email or password" }) };
    }

    const encoded = encodeString(password);

    // === 1️⃣ CHECK USER ===
    const userRes = await fetch(`${SUPABASE_URL}/rest/v1/infinity_users?email=eq.${encodeURIComponent(email)}`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    });

    const users = await userRes.json();
    let user = users[0];

    // === 2️⃣ SIGNUP MODE ===
    if (mode === "signup") {
      if (user) {
        return { statusCode: 409, body: JSON.stringify({ error: "User already exists" }) };
      }

      const createUser = await fetch(`${SUPABASE_URL}/rest/v1/infinity_users`, {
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
            created_at: nowISO(),
          },
        ]),
      });

      const newUser = await createUser.json();
      user = newUser[0];
      if (!createUser.ok || !user) throw new Error("User creation failed");

      // New user session
      const token = generateToken();
      const expires_at = nowPlusMinutes(1);

      await fetch(`${SUPABASE_URL}/rest/v1/infinity_sessions`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          {
            user_id: user.id,
            token,
            expires_at,
            device_id: device_id || "unknown",
            active: true,
            created_at: nowISO(),
          },
        ]),
      });

      return {
        statusCode: 200,
        body: JSON.stringify({
          message: "Signup success",
          user,
          session: { token, expires_at },
        }),
      };
    }

    // === 3️⃣ LOGIN MODE ===
    if (mode === "login") {
      if (!user) {
        return { statusCode: 404, body: JSON.stringify({ error: "User not found" }) };
      }

      if (user.encode !== encoded) {
        return { statusCode: 401, body: JSON.stringify({ error: "Invalid password" }) };
      }

      // === 4️⃣ CLEAN OLD SESSIONS ===
      await fetch(`${SUPABASE_URL}/rest/v1/infinity_sessions`, {
        method: "PATCH",
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ active: false }),
      });

      // deactivate expired sessions (server-wide safety)
      await fetch(
        `${SUPABASE_URL}/rest/v1/infinity_sessions?expires_at=lt.${encodeURIComponent(nowISO())}`,
        {
          method: "PATCH",
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ active: false }),
        }
      );

      // === 5️⃣ CREATE NEW SESSION ===
      const token = generateToken();
      const expires_at = nowPlusMinutes(1);

      const newSessionRes = await fetch(`${SUPABASE_URL}/rest/v1/infinity_sessions`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify([
          {
            user_id: user.id,
            token,
            expires_at,
            device_id: device_id || "unknown",
            active: true,
            created_at: nowISO(),
          },
        ]),
      });

      const newSession = await newSessionRes.json();
      if (!newSessionRes.ok) throw new Error("Session creation failed");

      return {
        statusCode: 200,
        body: JSON.stringify({
          message: "Login success",
          user,
          session: newSession[0],
        }),
      };
    }

    // === fallback ===
    return { statusCode: 400, body: JSON.stringify({ error: "Invalid mode" }) };
  } catch (err) {
    console.error("ZTAB encode.js error:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
}
