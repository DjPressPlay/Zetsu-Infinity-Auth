// netlify/functions/encode.js
import crypto from "node:crypto";

const SUPABASE_URL = "https://mxjjkvudfapooaftftzp.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_KEY;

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

export async function handler(event) {
  if (event.httpMethod !== "POST")
    return { statusCode: 405, body: JSON.stringify({ error: "Use POST" }) };

  try {
    const { email, password, display_name, device_id, mode } = JSON.parse(event.body || "{}");
    if (!email || !password)
      return { statusCode: 400, body: JSON.stringify({ error: "Missing email or password" }) };

    const encoded = encodeString(password);

    // === 1️⃣ GET USER ===
    const userRes = await fetch(`${SUPABASE_URL}/rest/v1/infinity_users?email=eq.${encodeURIComponent(email)}`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    });
    const users = await userRes.json();
    let user = users[0];

    // === 2️⃣ SIGNUP MODE ===
    if (mode === "signup") {
      if (user) return { statusCode: 409, body: JSON.stringify({ error: "User already exists" }) };

      const createRes = await fetch(`${SUPABASE_URL}/rest/v1/infinity_users`, {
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

      const newUser = await createRes.json();
      user = newUser[0];
      if (!createRes.ok || !user) throw new Error("User creation failed");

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

      console.log(`[ZTAB] Signup — new session created for ${email}`);
      return {
        statusCode: 200,
        body: JSON.stringify({ message: "Signup success", user, session: { token, expires_at } }),
      };
    }

    // === 3️⃣ LOGIN MODE ===
    if (mode === "login") {
      if (!user)
        return { statusCode: 404, body: JSON.stringify({ error: "User not found" }) };
      if (user.encode !== encoded)
        return { statusCode: 401, body: JSON.stringify({ error: "Invalid password" }) };

      // === 4️⃣ FETCH ACTIVE SESSIONS FOR USER ===
      const sessRes = await fetch(
        `${SUPABASE_URL}/rest/v1/infinity_sessions?user_id=eq.${user.id}&active=eq.true`,
        { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } }
      );
      const activeSessions = await sessRes.json();

      const now = new Date();
      let deactivatedCount = 0;

      // === 5️⃣ DEACTIVATE OLD OR EXPIRED ===
      for (const s of activeSessions) {
        const expired = new Date(s.expires_at) < now;
        const diffDevice = s.device_id !== device_id;
        if (expired || diffDevice) {
          await fetch(`${SUPABASE_URL}/rest/v1/infinity_sessions?id=eq.${s.id}`, {
            method: "PATCH",
            headers: {
              apikey: SUPABASE_KEY,
              Authorization: `Bearer ${SUPABASE_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ active: false }),
          });
          deactivatedCount++;
          console.log(`[ZTAB] Session ${s.id} deactivated (expired:${expired} diffDevice:${diffDevice})`);
        }
      }

      console.log(`[ZTAB] ${deactivatedCount} old sessions deactivated for user ${user.email}`);

      // === 6️⃣ CREATE NEW SESSION ===
      const token = generateToken();
      const expires_at = nowPlusMinutes(1);

      const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/infinity_sessions`, {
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

      const newSession = await insertRes.json();
      if (!insertRes.ok) throw new Error("Session creation failed");

      console.log(`[ZTAB] New session created for ${email} (device: ${device_id})`);

      return {
        statusCode: 200,
        body: JSON.stringify({ message: "Login success", user, session: newSession[0] }),
      };
    }

    return { statusCode: 400, body: JSON.stringify({ error: "Invalid mode" }) };
  } catch (err) {
    console.error("ZTAB encode.js error:", err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
}
