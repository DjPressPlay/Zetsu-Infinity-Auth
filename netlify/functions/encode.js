
// ZTAB Encode + Supabase Send
// Receives: { email, password, display_name }
// Converts (placeholder for SHA256 + Infinity Encode)
// Sends to Supabase table (uuid, email, encode, display_name, created_at)

import { createClient } from '@supabase/supabase-js'

export const handler = async (event) => {
  try {
    if (event.httpMethod === "OPTIONS")
      return { statusCode: 204 }

    if (event.httpMethod !== "POST")
      return { statusCode: 405, body: "Method Not Allowed" }

    const body = JSON.parse(event.body || "{}")
    const { email, password, display_name } = body

    if (!email || !password)
      return { statusCode: 400, body: "Missing required fields" }

    // -------------------------------
    // 🔐 Step 2 — Conversion Backend
    // -------------------------------
    // ⬜ 1. SHA-256 hashing placeholder
    // const shaEncoded = ...

    // ⬜ 2. Infinity Encode placeholder
    // const infinityEncoded = ...

    // combine or choose which to store
    const encoded = "/* PLACEHOLDER: SHA256 + Infinity output */"

    // -------------------------------
    // 📦 Step 3 — Send to Supabase
    // -------------------------------
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_KEY
    )

    const { data, error } = await supabase
      .from('your_table_name_here')
      .insert([{
        email,
        encode: encoded,
        display_name: display_name || null
      }])

    if (error) {
      console.error("Supabase insert error:", error)
      return { statusCode: 500, body: JSON.stringify({ error: "Database insert failed" }) }
    }

    return {
      statusCode: 200,
      body: JSON.stringify({
        encoded,
        status: "stored",
        id: data?.[0]?.id || null
      })
    }

  } catch (err) {
    console.error("Function error:", err)
    return { statusCode: 500, body: JSON.stringify({ error: "Internal Server Error" }) }
  }
}
