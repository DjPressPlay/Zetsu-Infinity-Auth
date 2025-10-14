// netlify/functions/encode.js
import crypto from "node:crypto";

const SUPABASE_URL = "https://mxjjkvudfapooaftftzp.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_KEY; // set securely in Netlify env vars

function encodeString(str) {// netlify/functions/encode.js
import crypto from "node:crypto";

const SUPABASE_URL = "https://mxjjkvudfapooaftftzp.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_KEY; // set securely in Netlify env vars

function encodeString(str) {
  return crypto.createHash("sha256").update(str).digest("hex");
}

function generateToken() {
  return crypto.randomBytes(24).toString("hex");
}

function nowPlusMinutes(mins = 1) {
  return new Date(Date.now() + mins * 60 * 1000).toISOString();
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Use POST" }) };
  }

  try {
    const { email, password, display_name, device_id } = JSON.parse(event.body || "{}");

    if (!email || !password) {
      return { statusCode: 400, body: JSON.stringify({ error: "Missing email or password" }) };
    }

    const encoded = encodeString(password);

    // === 1. Check user ===
    const userCheck = await fetch(
      `${SUPABASE_URL}/rest/v1/infinity_users?email=eq.${encodeURIComponent(email)}`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
      }
    );

    const users = await userCheck.json();
    let user = users[0];

    // === 2. If no user, create new ===
    if (!user) {
      const insertUser = await fetch(`${SUPABASE_URL}/rest/v1/infinity_users`, {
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

      const newUserArr = await insertUser.json();
      user = newUserArr[0];

      if (!insertUser.ok) throw new Error("User creation failed");

      // new user → make session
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
            created_at: new Date().toISOString(),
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

    // === 3. Existing user → verify password ===
    if (user.encode !== encoded) {
      return { statusCode: 401, body: JSON.stringify({ error: "Invalid password" }) };
    }

    // === 4. Invalidate old sessions ===
    await fetch(`${SUPABASE_URL}/rest/v1/infinity_sessions?user_id=eq.${user.id}`, {
      method: "PATCH",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ active: false }),
    });

    // === 5. Create a new session ===
    const token = generateToken();
    const expires_at = nowPlusMinutes(1);

    const sessionRes = await fetch(`${SUPABASE_URL}/rest/v1/infinity_sessions`, {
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
          created_at: new Date().toISOString(),
        },
      ]),
    });

    const newSession = await sessionRes.json();

    if (!sessionRes.ok) throw new Error("Session creation failed");

    return {
      statusCode: 200,
      body: JSON.stringify({
        message: "Login success",
        user,
        session: newSession[0],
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

  return crypto.createHash("sha256").update(str).digest("hex");
}

function generateToken() {
  return crypto.randomBytes(24).toString("hex");
}

function nowPlusHours(hours = 8) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Use POST" }) };
  }

  try {
    const { email, password, display_name, device_id } = JSON.parse(event.body || "{}");

    if (!email || !password) {
      return { statusCode: 400, body: JSON.stringify({ error: "Missing email or password" }) };
    }

    const encoded = encodeString(password);

    // === 1. Check user ===
    const userCheck = await fetch(
      `${SUPABASE_URL}/rest/v1/infinity_users?email=eq.${encodeURIComponent(email)}`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
      }
    );

    const users = await userCheck.json();
    let user = users[0];

    // === 2. If no user, create new ===
    if (!user) {
      const insertUser = await fetch(`${SUPABASE_URL}/rest/v1/infinity_users`, {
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

      const newUserArr = await insertUser.json();
      user = newUserArr[0];

      if (!insertUser.ok) throw new Error("User creation failed");

      // new user → make session
      const token = generateToken();
      const expires_at = nowPlusHours(8);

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
            created_at: new Date().toISOString(),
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

    // === 3. Existing user → verify password ===
    if (user.encode !== encoded) {
      return { statusCode: 401, body: JSON.stringify({ error: "Invalid password" }) };
    }

    // === 4. Create a new session ===
    const token = generateToken();
    const expires_at = nowPlusHours(8);

    const sessionRes = await fetch(`${SUPABASE_URL}/rest/v1/infinity_sessions`, {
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
          created_at: new Date().toISOString(),
        },
      ]),
    });

    const newSession = await sessionRes.json();

    if (!sessionRes.ok) throw new Error("Session creation failed");

    return {
      statusCode: 200,
      body: JSON.stringify({
        message: "Login success",
        user,
        session: newSession[0],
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
