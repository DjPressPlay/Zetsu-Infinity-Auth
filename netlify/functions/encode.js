// netlify/functions/encode.js
import { createClient } from "@supabase/supabase-js";
import * as crypto from "crypto";

const SUPABASE_URL = "https://mxjjkvudfapooaftftzp.supabase.co";
const SUPABASE_SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE; // set in Netlify → Site Settings → Environment Variables

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE);

// === Infinity Encoder (SHA-256) ===
function encodeString(str) {
  return crypto.createHash("sha256").update(str).digest("hex");
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: "Method Not Allowed" }),
    };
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

    // === Check if user exists ===
    const { data: existing, error: checkError } = await supabase
      .from("infinity_users")
      .select("*")
      .eq("email", email)
      .maybeSingle();

    if (checkError) throw checkError;

    // === Login ===
    if (existing) {
      if (existing.encode === encoded) {
        return {
          statusCode: 200,
          body: JSON.stringify({
            message: "Login success",
            user: existing,
          }),
        };
      }
      return {
        statusCode: 401,
        body: JSON.stringify({ error: "Invalid password" }),
      };
    }

    // === Create New User ===
    const { data, error: insertError } = await supabase
      .from("infinity_users")
      .insert([
        {
          email,
          encode: encoded,
          display_name: display_name || email.split("@")[0],
          created_at: new Date().toISOString(),
        },
      ])
      .select("*");

    if (insertError) throw insertError;

    return {
      statusCode: 200,
      body: JSON.stringify({
        message: "Signup success",
        user: data[0],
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
