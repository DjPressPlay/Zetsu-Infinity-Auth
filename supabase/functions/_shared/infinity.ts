// Zetsu Infinity Auth — custom authentication, no Supabase Auth dependency.
import { timingSafeEqual } from "node:crypto";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, cache-control, apikey, authorization",
  "Cache-Control": "no-store",
};
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export function response(data: unknown, status = 200) {
  return Response.json(data, { status, headers: cors });
}
export function serve(handler: (body: Record<string, unknown>) => Promise<unknown>) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST") return response({ error: "Use POST" }, 405);
    try {
      const raw = await req.text();
      if (raw.length > 24000) throw new ApiError(413, "Request too large");
      let body;
      try { body = JSON.parse(raw); } catch { throw new ApiError(400, "Invalid JSON"); }
      if (!body || typeof body !== "object" || Array.isArray(body)) throw new ApiError(400, "Invalid request");
      return response(await handler(body));
    } catch (err) {
      if (err instanceof ApiError) return response({ error: err.message }, err.status);
      console.error("Zetsu Auth: backend request failed");
      return response({ error: "Authentication service unavailable" }, 500);
    }
  });
}
export async function db(path: string, method = "GET", body?: unknown) {
  const url = Deno.env.get("SUPABASE_URL");
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
  const key = keys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Missing server credentials");
  const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json", Prefer: "return=representation" };
  if (!key.startsWith("sb_secret_")) headers.Authorization = "Bearer " + key;
  const res = await fetch(url + "/rest/v1/" + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) {
    if (data.code === "23505") throw new ApiError(409, "Account already exists");
    throw new Error("Database operation failed");
  }
  return data;
}
export function query(table: string, filters: Record<string,string>) {
  return table + "?" + new URLSearchParams(filters).toString();
}
const encoder = new TextEncoder();
function hex(bytes: Uint8Array) { return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(""); }
function unhex(value: string) { return Uint8Array.from(value.match(/../g) || [], b => parseInt(b, 16)); }
export async function sha256(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
}
const ITERATIONS = 600000;
async function derive(password: string, salt: Uint8Array) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, key, 256)));
}
export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return "pbkdf2-sha256$600000$" + hex(salt) + "$" + await derive(password, salt);
}
function equal(a: string, b: string) {
  return a.length === b.length && timingSafeEqual(encoder.encode(a), encoder.encode(b));
}
export async function checkPassword(password: string, stored: string) {
  if (/^[a-f0-9]{64}$/i.test(stored)) return { valid: equal(await sha256(password), stored.toLowerCase()), legacy: true };
  const match = /^pbkdf2-sha256\$600000\$([a-f0-9]{32})\$([a-f0-9]{64})$/.exec(stored);
  return { valid: !!match && equal(await derive(password, unhex(match[1])), match[2]), legacy: false };
}
export function publicUser(user: any) {
  return { id: user.id, email: user.email, display_name: user.display_name };
}
export async function createSession(userId: string, deviceId: string) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const now = new Date();
  const expires = new Date(now.getTime() + 60000).toISOString();
  const rows = await db("infinity_sessions", "POST", {
    user_id: userId, token: await sha256(token), device_id: deviceId,
    active: true, created_at: now.toISOString(), expires_at: expires,
  });
  if (!rows[0]) throw new Error("Session creation failed");
  return { id: rows[0].id, token, user_id: userId, device_id: deviceId, active: true, created_at: now.toISOString(), expires_at: expires };
}
export async function findSession(token: unknown) {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return null;
  const now = new Date().toISOString();
  const rows = await db(query("infinity_sessions", { token: "eq." + await sha256(token), active: "eq.true", expires_at: "gt." + now, limit: "1" }));
  const session = rows[0];
  if (!session || !(Date.parse(session.expires_at) > Date.now())) return null;
  const users = await db(query("infinity_users", { id: "eq." + session.user_id, select: "id,email,display_name", limit: "1" }));
  if (!users[0]) return null;
  return { session, user: publicUser(users[0]) };
}
