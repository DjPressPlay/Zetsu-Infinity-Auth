const crypto = require("crypto");
require("dotenv").config(); // Node.js built-in module for cryptographic functions

/**
 * Handles user registration by hashing the password and inserting data into a custom 
 * Supabase table via the PostgREST API.
 * * NOTE: This method bypasses Supabase's secure, built-in Authentication system (auth.users).
 * Using simple SHA-256 for passwords is NOT recommended for production environments.
 *
 * @param {object} event The serverless function event object (e.g., from AWS Lambda, Netlify).
 * @returns {object} The HTTP response object.
 */
exports.handler = async (event) => {
    // 1. Method Check
    if (event.httpMethod !== "POST") {
        return {
            statusCode: 405,
            body: JSON.stringify({ error: "Method Not Allowed" }),
        };
    }

    // 2. Parse Request Body
    let body;
    try {
        body = JSON.parse(event.body || "{}");
    } catch (e) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: "Invalid JSON body" }),
        };
    }
    
    const { email, password, display_name } = body;

    if (!email || !password) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: "Email and password are required" }),
        };
    }

    // === 3. SHA-256 Implementation (Replaces Placeholder) ===
    // WARNING: Use bcrypt or Argon2 instead of plain SHA-256 for real security.
    const hashed = crypto.createHash('sha256').update(password).digest('hex'); 

    // === 4. Infinity Code Placeholder (Logic not changed as it is custom) ===
    const encoded = `∞encode(${hashed})`; 

    // === 5. Supabase Environment Variables ===
    const SUPABASE_URL = process.env.SUPABASE_URL;
    const SUPABASE_KEY = process.env.SUPABASE_KEY;

    if (!SUPABASE_URL || !SUPABASE_KEY) {
         return {
            statusCode: 500,
            body: JSON.stringify({ error: "Supabase environment variables are not set." }),
        };
    }

    // === 6. Supabase PostgREST Insert ===
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/infinity_users`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                // Using the anon key is common for PostgREST inserts from a serverless function
                "apikey": SUPABASE_KEY, 
                "Authorization": `Bearer ${SUPABASE_KEY}`,
                // Request a minimal response to speed things up
                "Prefer": "return=minimal" 
            },
            body: JSON.stringify({
                email,
                ENCODE: encoded, // Assuming 'ENCODE' is the column name in 'infinity_users'
                display_name
            })
        });

        // 7. Handle Response
        if (res.ok) {
            return {
                statusCode: 201, // 201 Created is often better for a successful POST insert
                body: JSON.stringify({ message: "User created successfully", encoded }),
            };
        } else {
            // Read the full error message from Supabase/PostgREST if available
            const errorText = await res.text();
            console.error("Supabase Insert Error:", res.status, errorText);
            
            return {
                statusCode: res.status || 500,
                body: JSON.stringify({ 
                    error: "Data insertion failed on the database side.", 
                    details: errorText.substring(0, 200) + '...' // Limit detail size for response
                }),
            };
        }
    } catch (e) {
        console.error("Network or Fetch Error:", e);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: "Internal Server Error during fetch operation." }),
        };
    }
};
